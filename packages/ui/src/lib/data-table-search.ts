import { z } from "zod"
import type { DataTableChangeOptions } from "../components/data-table"
import type { DataTableSort, DataTableState } from "./data-table-state"

/**
 * The bridge between a `DataTable`'s state and the URL's search params, with plain objects in
 * and out, so any router can carry it: `@underpin/ui/router` wires it to TanStack Router, and a
 * Next.js app hands the same objects to nuqs. The URL holds only what differs from the default:
 * page 1, the default sort and an empty search stay out of it.
 */

/**
 * The search params a table reads. Each one the URL leaves out, or names in a form the table
 * cannot read, is the default, so a stale or edited link never fails the route. A page arrives
 * as a number from a router that parses JSON and as a string from one that does not.
 */
export const dataTableSearchSchema = z.object({
  page: z.coerce.number().int().min(2).optional().catch(undefined),
  sort: z.string().optional().catch(undefined),
  order: z.enum(["asc", "desc"]).optional().catch(undefined),
  query: z.string().optional().catch(undefined),
})

/** A table's search params. Each one left out is the default. */
export type DataTableSearch = z.infer<typeof dataTableSearchSchema>

export interface DataTableSearchOptions {
  /** The sort while the URL names none. Left out, the server's own order applies. */
  sort?: DataTableSort
  /** Rows on a page, for a paged table whose page size never moves. */
  perPage?: number
}

/**
 * The direction the URL names, or the default sort's. A column the reader chose without a
 * direction reads in the default's direction too, so a written sort needs no order beside it.
 */
function isDescending(search: DataTableSearch, sort: DataTableSort | undefined) {
  if (search.order) return search.order === "desc"
  return sort?.desc ?? false
}

/** The table's state from the URL, with the defaults filled in. */
export function readDataTableSearch(
  search: DataTableSearch,
  { sort, perPage }: DataTableSearchOptions = {},
): DataTableState {
  const id = search.sort ?? sort?.id

  return {
    page: search.page ?? 1,
    perPage,
    sort: id === undefined ? undefined : { id, desc: isDescending(search, sort) },
    search: search.query,
  }
}

/**
 * The URL for a table's state, with the defaults left out. Every key is present, undefined when
 * it is the default, so spreading the result over the current search params clears them.
 */
export function writeDataTableSearch(
  state: DataTableState,
  { sort: defaultSort }: DataTableSearchOptions = {},
): DataTableSearch {
  const { page = 1, sort, search } = state
  const defaultDesc = defaultSort?.desc ?? false

  return {
    page: page > 1 ? page : undefined,
    sort: sort && sort.id !== defaultSort?.id ? sort.id : undefined,
    order: sort && sort.desc !== defaultDesc ? (sort.desc ? "desc" : "asc") : undefined,
    query: search?.trim() ? search : undefined,
  }
}

/**
 * Whether the URL names a page the table cannot read (`?page=1`, `?page=0`, `?page=abc`). A
 * route redirects to the address without it, so the address shows what the table shows.
 */
export function hasUnreadablePage(raw: Record<string, unknown>, search: DataTableSearch) {
  return "page" in raw && search.page === undefined
}

export interface DataTableSearchPropsOptions extends DataTableSearchOptions {
  search: DataTableSearch
  /** Writes the new search params to the URL. */
  onSearchChange: (search: DataTableSearch, navigation: DataTableChangeOptions) => void
}

/**
 * The `state` and `onStateChange` that keep a `DataTable` in the URL. A new page or sort adds a
 * history entry, so Back returns to it. A page the table corrected past the end, and a search
 * typed a key at a time, replace the entry instead.
 */
export function getDataTableSearchProps({
  search,
  onSearchChange,
  ...options
}: DataTableSearchPropsOptions) {
  const state = readDataTableSearch(search, options)

  return {
    state,
    onStateChange: (next: DataTableState, { replace }: DataTableChangeOptions) =>
      onSearchChange(writeDataTableSearch(next, options), {
        replace: replace || (next.search ?? "") !== (state.search ?? ""),
      }),
  }
}
