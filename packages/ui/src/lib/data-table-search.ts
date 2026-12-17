import { formatCount, formatNumber } from "@underpin/utils"
import { z } from "zod"
import { getTableFilterState } from "./data-table-filters"
import type { DataTableChangeOptions, DataTableSort, DataTableState } from "./data-table-types"

type DataTableSearchField = "page" | "perPage" | "sort" | "order" | "query"

/** Rename URL parameters, for example `{ query: "search" }` for `?search=`. */
export type DataTableSearchKeys = Partial<Record<DataTableSearchField, string>>

type DataTableSearchKey<
  Keys extends DataTableSearchKeys,
  Field extends DataTableSearchField,
> = Keys[Field] extends string ? Keys[Field] : Field

type SearchParams = Record<string, unknown>

interface CountQuery<View extends string> {
  data?: { total: number; counts?: Partial<Record<View | "all", number>> }
  isPlaceholderData: boolean
}

// Routers that parse JSON can turn numeric queries or booleans into non-string values.
const textParam = z
  .preprocess(
    value => value ?? undefined,
    z
      .union([z.string(), z.number(), z.boolean()])
      .transform(value => String(value))
      .optional(),
  )
  .catch(undefined)

function createFieldShape(perPageOptions: readonly number[]) {
  return {
    page: z.coerce.number().int().min(2).optional().catch(undefined),
    perPage: z.coerce
      .number()
      .refine(value => perPageOptions.includes(value))
      .optional()
      .catch(undefined),
    sort: textParam,
    order: z.enum(["asc", "desc"]).optional().catch(undefined),
    query: textParam,
  }
}

type DataTableSearchShape<Keys extends DataTableSearchKeys> = {
  [Field in DataTableSearchField as DataTableSearchKey<Keys, Field>]: ReturnType<
    typeof createFieldShape
  >[Field]
}

export interface DataTableSearchOptions<Keys extends DataTableSearchKeys> {
  keys?: Keys
  /** Only listed sizes appear in the URL. Omit to keep page size out of the URL. */
  perPageOptions?: readonly number[]
  /** Default page size when the URL omits it. */
  perPage?: number
  /** Default sort. Omit to use the server’s order. */
  sort?: DataTableSort
  /** Use `null` to clear parameters in nuqs. TanStack Router uses the default `undefined`. */
  clearValue?: null
  readFilters?: (search: SearchParams) => DataTableState["filters"]
  /**
   * Include each filter key and set cleared values to `undefined`. `write` substitutes
   * `clearValue`.
   */
  writeFilters?: (filters: NonNullable<DataTableState["filters"]>) => SearchParams
}

export interface DataTableSearchProps {
  state: DataTableState
  onStateChange: (state: DataTableState, options: DataTableChangeOptions) => void
}

export interface DataTableSearchPropsOptions {
  search: SearchParams
  onSearchChange: (search: SearchParams, navigation: DataTableChangeOptions) => void
}

// A column without an explicit order inherits the default sort direction.
function isDescending(order: "asc" | "desc" | undefined, sort: DataTableSort | undefined) {
  if (order) return order === "desc"
  return sort?.desc ?? false
}

/**
 * Maps URL parameters to table state. Extend `schema` for custom fields. `read` accepts raw or
 * parsed parameters and falls back to defaults. `write` clears defaults when merged into existing
 * parameters. Use `hasUnreadablePage` to redirect invalid pages and explicit page 1. `getProps`
 * replaces history for typed searches and page corrections.
 *
 * `getCountLabel(search, query)` formats `data.counts.all` across views, falling back to
 * `data.total`. A search or active filter adds “match” or “matches”. Missing and placeholder
 * results return `undefined`.
 */
export function createDataTableSearch<const Keys extends DataTableSearchKeys = {}>({
  keys,
  perPageOptions = [],
  perPage: defaultPerPage,
  sort: defaultSort,
  clearValue,
  readFilters,
  writeFilters,
}: DataTableSearchOptions<Keys> = {}) {
  const fields = createFieldShape(perPageOptions)
  const fieldSchema = z.object(fields)

  function key(field: DataTableSearchField) {
    return keys?.[field] ?? field
  }

  const names = Object.keys(fields).map(field => key(field as DataTableSearchField))
  const repeated = names.find((name, index) => names.indexOf(name) !== index)
  if (repeated) throw new Error(`Two table fields share the search param "${repeated}"`)

  const schema = z.object(
    Object.fromEntries(
      Object.entries(fields).map(([field, value]) => [key(field as DataTableSearchField), value]),
    ) as DataTableSearchShape<Keys>,
  )

  function read(search: SearchParams): DataTableState {
    const fieldValues = fieldSchema.parse({
      page: search[key("page")],
      perPage: search[key("perPage")],
      sort: search[key("sort")],
      order: search[key("order")],
      query: search[key("query")],
    })
    const id = fieldValues.sort ?? defaultSort?.id

    return {
      page: fieldValues.page ?? 1,
      perPage: fieldValues.perPage ?? defaultPerPage,
      sort:
        id === undefined ? undefined : { id, desc: isDescending(fieldValues.order, defaultSort) },
      search: fieldValues.query,
      filters: readFilters?.(search),
    }
  }

  function formatCountLabel<View extends string>(search: SearchParams, query: CountQuery<View>) {
    if (!query.data || query.isPlaceholderData) return

    const { isFiltered } = getTableFilterState(read(search))
    const total = query.data.counts?.all ?? query.data.total
    return isFiltered ? formatCount(total, "match", "matches") : formatNumber(total)
  }

  function write(state: DataTableState): SearchParams {
    const { page = 1, perPage, sort, search, filters } = state
    const defaultDesc = defaultSort?.desc ?? false
    const direction = sort?.desc ? "desc" : "asc"
    const offered = perPage !== undefined && perPageOptions.includes(perPage)
    const params: SearchParams = {
      [key("page")]: page > 1 ? page : undefined,
      [key("perPage")]: offered && perPage !== defaultPerPage ? perPage : undefined,
      [key("sort")]: sort && sort.id !== defaultSort?.id ? sort.id : undefined,
      [key("order")]: sort && sort.desc !== defaultDesc ? direction : undefined,
      [key("query")]: search?.trim() ? search : undefined,
      ...writeFilters?.(filters ?? {}),
    }

    return Object.fromEntries(
      Object.entries(params).map(([name, value]) => [name, value ?? clearValue]),
    )
  }

  function hasUnreadablePage(raw: SearchParams) {
    const value = raw[key("page")]
    return value !== undefined && value !== null && fields.page.parse(value) === undefined
  }

  function getProps({ search, onSearchChange }: DataTableSearchPropsOptions): DataTableSearchProps {
    const state = read(search)

    return {
      state,
      onStateChange: (next, { replace }) =>
        onSearchChange(write(next), {
          replace: replace || (next.search ?? "") !== (state.search ?? ""),
        }),
    }
  }

  return {
    schema,
    read,
    write,
    getCountLabel: formatCountLabel,
    hasUnreadablePage,
    getProps,
    clearValue,
    perPageOptions,
  }
}

export type DataTableSearch<Keys extends DataTableSearchKeys = {}> = ReturnType<
  typeof createDataTableSearch<Keys>
>
