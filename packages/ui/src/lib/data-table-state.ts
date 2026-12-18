import {
  type ColumnDef,
  type ColumnVisibilityState,
  columnVisibilityFeature,
  createColumnHelper,
  metaHelper,
  type RowData,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
} from "@tanstack/react-table"
import { clamp, getPageCount as countPages } from "@underpin/utils"
import type { TableColumnPriority } from "../components/composites/table"
import type { DataTableSort, DataTableState } from "./data-table-types"

export type { DataTableSort, DataTableState } from "./data-table-types"

export interface DataTableColumnMeta {
  align?: "start" | "end"
  /** Defaults to `minmax(0,1fr)`. Use a fixed width for numeric columns. */
  width?: string
  /** Hide below 672px for `medium`, 896px for `low` or 1152px for `lowest`. */
  priority?: TableColumnPriority
  /** `true` sorts ascending first. Use `descending` to reverse the first sort. */
  sortable?: boolean | "ascending" | "descending"
  /** Set to `false` to skip this column in loading rows. */
  skeleton?: boolean
  /** Column picker name for a non-string header. */
  label?: string
  /** Hide by default until the user overrides the setting in the column picker. */
  hidden?: boolean
}

export const DATA_TABLE_FEATURES = tableFeatures({
  rowSortingFeature,
  rowSelectionFeature,
  columnVisibilityFeature,
  columnMeta: metaHelper<DataTableColumnMeta>(),
})

export type DataTableFeatures = typeof DATA_TABLE_FEATURES

/** Return a table cell component from `cell` to inherit the column’s alignment and priority. */
export function createDataTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>()
}

export const DEFAULT_PER_PAGE = 25

function isSameSort(one: DataTableSort | undefined, other: DataTableSort | undefined) {
  return one?.id === other?.id && one?.desc === other?.desc
}

function isSameFilters(one: DataTableState["filters"], other: DataTableState["filters"]) {
  const keys = new Set([...Object.keys(one ?? {}), ...Object.keys(other ?? {})])

  return [...keys].every(key => {
    const left = one?.[key] ?? []
    const right = other?.[key] ?? []
    return left.length === right.length && left.every(value => right.includes(value))
  })
}

/** Restarts on page 1 when the sort, search, filters or page size change. */
export function changeDataTableState(
  state: DataTableState,
  change: Partial<DataTableState>,
): DataTableState {
  const next = { ...state, ...change }
  const restarts =
    ("sort" in change && !isSameSort(state.sort, change.sort)) ||
    ("search" in change && (state.search ?? "") !== (change.search ?? "")) ||
    ("filters" in change && !isSameFilters(state.filters, change.filters)) ||
    ("perPage" in change && state.perPage !== change.perPage)

  return restarts ? { ...next, page: 1 } : next
}

/** An empty table still has one page. */
export function getPageCount(total: number, perPage: number) {
  return Math.max(1, countPages(total, perPage))
}

/** Keeps stale page numbers within the current page range. */
export function clampPage(page: number, pageCount: number) {
  return clamp(Math.floor(page), 1, pageCount)
}

/** Identifies the current rows so the table can clear a selection when the row set changes. */
export function formatRowSetKey({ page, perPage, sort, search, filters }: DataTableState) {
  // Match `isSameFilters` even when the filters arrive in a different order.
  const filterKey = Object.entries(filters ?? {})
    .filter(([, values]) => values.length > 0)
    .map(([field, values]) => [field, values.toSorted()])
    .toSorted(([one], [other]) => String(one).localeCompare(String(other)))

  return JSON.stringify([page, perPage, sort?.id, sort?.desc, search ?? "", filterKey])
}

function formatStorageKey(storageKey: string) {
  return `underpin:data-table:${storageKey}:columns`
}

/** Reads hidden defaults using the same column IDs as TanStack Table. */
export function getDefaultColumnVisibility<TData extends RowData>(
  columns: readonly ColumnDef<DataTableFeatures, TData, unknown>[],
) {
  const visibility: ColumnVisibilityState = {}

  for (const column of columns) {
    if ("columns" in column && column.columns) {
      Object.assign(visibility, getDefaultColumnVisibility(column.columns))
    }
    if (!column.meta?.hidden) continue

    const accessorKey =
      "accessorKey" in column && typeof column.accessorKey === "string"
        ? column.accessorKey.replaceAll(".", "_")
        : undefined
    const id = column.id ?? accessorKey ?? (typeof column.header === "string" ? column.header : "")
    if (id) visibility[id] = false
  }

  return visibility
}

/** Store only overrides so untouched columns follow future defaults. */
export function getColumnVisibilityChoices(
  visibility: ColumnVisibilityState,
  defaults: ColumnVisibilityState,
): ColumnVisibilityState {
  return Object.fromEntries(
    Object.entries(visibility).filter(([id, shown]) => shown !== (defaults[id] ?? true)),
  )
}

/** Returns an empty object when saved choices are missing, invalid or inaccessible. */
export function readColumnVisibility(storageKey: string): ColumnVisibilityState {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(formatStorageKey(storageKey)) ?? "{}")
    if (typeof stored !== "object" || stored === null || Array.isArray(stored)) return {}

    return Object.fromEntries(
      Object.entries(stored).filter(
        (entry): entry is [string, boolean] => typeof entry[1] === "boolean",
      ),
    )
  } catch {
    return {}
  }
}

/** Saves column overrides when the browser allows local storage. */
export function writeColumnVisibility(storageKey: string, choices: ColumnVisibilityState) {
  try {
    localStorage.setItem(formatStorageKey(storageKey), JSON.stringify(choices))
  } catch {}
}
