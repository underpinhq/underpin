"use client"

import type { RowData } from "@tanstack/react-table"
import { type ReactNode, useState } from "react"
import {
  type DataTableCountQuery,
  formatTableCountLabel,
  getTableFilterState,
} from "../lib/data-table-filters"
import type { DataTableSearch } from "../lib/data-table-search"
import { formatRowSetKey } from "../lib/data-table-state"
import type { DataTableChangeOptions } from "../lib/data-table-types"
import { SearchIcon } from "../lib/icons"
import { Button } from "./button"
import { DataTable, type DataTableProps } from "./data-table"
import { TableErrorState } from "./error-state"
import { TableMessage } from "./table"
import { Tabs, TabsCount, TabsList, TabsTrigger } from "./tabs"

export interface DataTableView<Value extends string = string> {
  value: Value
  label: ReactNode
  /** Highlights nonzero counts. */
  tone?: "warning" | "danger"
}

export interface DataTableViewsProps<Value extends string> {
  /** Accessible name for the tabs. */
  label: string
  views: readonly DataTableView<Value>[]
  /** Omit a view's count while it loads. */
  counts?: Partial<Record<Value, number>>
  value: Value
  onValueChange: (value: Value) => void
  format?: (value: number) => string
}

/** Switches table views with an optional count on each tab. */
export function DataTableViews<Value extends string>({
  label,
  views,
  counts,
  value,
  onValueChange,
  format = String,
}: DataTableViewsProps<Value>) {
  return (
    <Tabs value={value} onValueChange={next => onValueChange(next as Value)}>
      <TabsList variant="underline" aria-label={label}>
        {views.map(view => {
          const count = counts?.[view.value]

          return (
            <TabsTrigger key={view.value} value={view.value}>
              {view.label}
              {count !== undefined && (
                <TabsCount tone={count > 0 ? view.tone : undefined}>{format(count)}</TabsCount>
              )}
            </TabsTrigger>
          )
        })}
      </TabsList>
    </Tabs>
  )
}

/** Accepts a TanStack Query result with `{ items, total }` data. */
export interface PagedDataTableQuery<TData> {
  data?: { items: TData[]; total: number }
  error: unknown
  isPending: boolean
  /** Dims the previous page while the next page loads. */
  isPlaceholderData: boolean
  refetch: () => unknown
}

export interface UseDataTableCountLabelOptions<View extends string = string> {
  table: Pick<DataTableSearch, "read">
  search: Record<string, unknown>
  query: DataTableCountQuery<View>
  /** Table name and any other inputs that affect the count outside search and filters. */
  scope: readonly [string, ...string[]]
}

interface SelectedCountOptions<Data> extends Omit<UseDataTableCountLabelOptions, "query"> {
  query: Omit<DataTableCountQuery<string>, "data"> & { data?: Data }
  /** Return the count across all views, or undefined to hide the label. */
  getCount: (data: Data) => number | undefined
}

/**
 * Keeps the last confirmed overall count while a new view, page or sort loads.
 * A fallback `total` belongs to one view, so it only appears on settled results.
 */
export function useDataTableCountLabel<View extends string, Data = unknown>(
  options: UseDataTableCountLabelOptions<View> | SelectedCountOptions<Data>,
) {
  const { table, search, query, scope } = options
  const { search: text, filters } = table.read(search)
  const matches = { search: text, filters }
  let all: number | undefined
  let viewTotal: number | undefined
  if ("getCount" in options) {
    const { data } = options.query
    if (data !== undefined) all = options.getCount(data)
  } else {
    all = options.query.data?.counts?.all
    viewTotal = options.query.data?.total
  }

  const key = JSON.stringify([scope, formatRowSetKey(matches)])
  const current = all === undefined ? undefined : { key, all, dataUpdatedAt: query.dataUpdatedAt }
  const [confirmed, setConfirmed] = useState(query.isPlaceholderData ? undefined : current)

  if (query.isPlaceholderData) {
    if (confirmed?.key !== key || confirmed.all !== all) return
  } else if (
    confirmed?.key === key &&
    confirmed.dataUpdatedAt !== undefined &&
    current?.dataUpdatedAt !== undefined &&
    current.dataUpdatedAt < confirmed.dataUpdatedAt
  ) {
    return formatTableCountLabel(matches, { total: confirmed.all })
  } else if (
    confirmed?.key !== current?.key ||
    confirmed?.all !== current?.all ||
    confirmed?.dataUpdatedAt !== current?.dataUpdatedAt
  ) {
    setConfirmed(current)
  }

  const total = all ?? viewTotal
  if (total !== undefined) return formatTableCountLabel(matches, { total })
}

export interface PagedDataTableEmpty {
  icon: ReactNode
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
}

export interface PagedDataTableView<Value extends string = string> extends DataTableView<Value> {
  /** Overrides the empty state for this view. */
  empty?: Partial<PagedDataTableEmpty>
  /**
   * When true, an empty view shows the filtered message and clearing filters returns to the first
   * view. Defaults to true for views without a custom empty state, except the first view.
   */
  narrows?: boolean
}

export interface PagedDataTableViews<Value extends string = string> {
  /** URL parameter for the selected view. The default first view omits it. */
  param: string
  /** Accessible name for the tabs. */
  label: string
  options: readonly PagedDataTableView<Value>[]
  /** Counts under the current search. Omit while loading. */
  counts?: Partial<Record<Value, number>>
}

export interface PagedDataTableFiltered {
  /** Defaults to "Nothing matches". */
  title?: ReactNode
  description?: ReactNode
  /** Replaces the description when a search has no matches. */
  hint?: ReactNode
  /** Clears the search, filters and any view that narrows the results. */
  clearLabel?: ReactNode
}

export interface PagedDataTableError {
  /** Defaults to "Couldn’t load this data". */
  title?: ReactNode
  description?: ReactNode
  retryLabel?: ReactNode
}

export interface PagedDataTableProps<
  TData extends RowData,
  Value extends string = string,
> extends Omit<
  DataTableProps<TData>,
  "data" | "pagination" | "loading" | "message" | "state" | "onStateChange"
> {
  /** Create with `createDataTableSearch`. Its `perPageOptions` enable the page size selector. */
  table: Pick<DataTableSearch, "getProps" | "write" | "clearValue"> &
    Partial<Pick<DataTableSearch, "perPageOptions">>
  /** Include the route's other search parameters along with the table's. */
  search: Record<string, unknown>
  /** Merge changes into the URL. Add a history entry unless `replace` is set. */
  onSearchChange: (search: Record<string, unknown>, options: DataTableChangeOptions) => void
  query: PagedDataTableQuery<TData>
  views?: PagedDataTableViews<Value>
  /** Use `header` with `PagedDataTableTabs` to move tabs above the default toolbar position. */
  tabs?: "toolbar" | "header"
  empty: PagedDataTableEmpty
  filtered?: PagedDataTableFiltered
  error?: PagedDataTableError
}

// Reuse the array so the table input stays stable until data arrives.
const NO_ROWS: never[] = []

const FILTERED_TITLE = "Nothing matches"
const CLEAR_LABEL = "Clear filters"

export interface UsePagedDataTableViewOptions<Value extends string = string> {
  /** The table configuration from `createDataTableSearch`. */
  table: Pick<DataTableSearch, "getProps" | "write" | "clearValue">
  /** Include the route's other search parameters along with the table's. */
  search: Record<string, unknown>
  /** Merge changes into the URL. Add a history entry unless `replace` is set. */
  onSearchChange: (search: Record<string, unknown>, options: DataTableChangeOptions) => void
  /** Without views, `writeView` leaves the parameters unchanged. */
  views?: PagedDataTableViews<Value>
}

/**
 * Reads the selected view from the URL and falls back to the first view. Changing views resets the
 * table to page 1.
 */
export function usePagedDataTableView<Value extends string = string>({
  table,
  search,
  onSearchChange,
  views,
}: UsePagedDataTableViewOptions<Value>) {
  const firstView = views?.options[0]
  const value = views ? search[views.param] : undefined
  const view = views?.options.find(option => option.value === value) ?? firstView
  const narrows = view !== undefined && view !== firstView && (view.narrows ?? !view.empty)

  function writeView(next?: Value): Record<string, unknown> {
    if (!views) return {}
    return {
      [views.param]: next === undefined || next === firstView?.value ? table.clearValue : next,
    }
  }

  function changeView(next: Value) {
    const { state } = table.getProps({ search, onSearchChange })
    onSearchChange(
      { ...table.write({ ...state, page: 1 }), ...writeView(next) },
      { replace: false },
    )
  }

  return { view, narrows, writeView, changeView }
}

export interface PagedDataTableTabsProps<
  Value extends string = string,
> extends UsePagedDataTableViewOptions<Value> {
  views: PagedDataTableViews<Value>
  format?: (value: number) => string
}

/**
 * Renders view tabs outside the table, such as in a pinned header. Use the same view options and
 * set `tabs="header"` on the table.
 */
export function PagedDataTableTabs<Value extends string = string>({
  views,
  format,
  ...options
}: PagedDataTableTabsProps<Value>) {
  const { view, changeView } = usePagedDataTableView({ ...options, views })
  if (!view) return null

  return (
    <DataTableViews
      label={views.label}
      views={views.options}
      counts={views.counts}
      value={view.value}
      format={format}
      onValueChange={changeView}
    />
  )
}

/**
 * Shows one page of server results and keeps the table state in the URL. Previous rows stay
 * visible while the next page loads.
 */
export function PagedDataTable<TData extends RowData, Value extends string = string>({
  table,
  search,
  onSearchChange,
  query,
  views,
  tabs: tabsPlacement = "toolbar",
  empty,
  filtered,
  error,
  toolbar,
  format,
  ...props
}: PagedDataTableProps<TData, Value>) {
  const tableProps = table.getProps({ search, onSearchChange })
  const { state } = tableProps
  const { view, narrows, writeView } = usePagedDataTableView({
    table,
    search,
    onSearchChange,
    views,
  })

  function clearFilters() {
    onSearchChange(
      {
        ...table.write({ ...state, page: 1, search: undefined, filters: {} }),
        ...(narrows ? writeView() : {}),
      },
      { replace: false },
    )
  }

  function renderMessage() {
    if (query.error && !query.data) {
      return (
        <TableErrorState
          title={error?.title}
          description={error?.description}
          retryLabel={error?.retryLabel}
          onRetry={() => void query.refetch()}
        />
      )
    }

    const { searched, isFiltered } = getTableFilterState(state)
    if (isFiltered || narrows) {
      return (
        <TableMessage
          kind="filtered"
          icon={searched ? <SearchIcon /> : undefined}
          title={filtered?.title ?? FILTERED_TITLE}
          description={searched ? (filtered?.hint ?? filtered?.description) : filtered?.description}
          action={
            <Button variant="secondary" size="sm" onClick={clearFilters}>
              {filtered?.clearLabel ?? CLEAR_LABEL}
            </Button>
          }
        />
      )
    }

    return <TableMessage kind="empty" {...empty} {...view?.empty} />
  }

  const tabs = tabsPlacement === "toolbar" && views && (
    <PagedDataTableTabs
      table={table}
      search={search}
      views={views}
      format={format}
      onSearchChange={onSearchChange}
    />
  )

  return (
    <DataTable
      data={query.data?.items ?? NO_ROWS}
      pagination={{
        type: "pages",
        total: query.data?.total,
        perPageOptions: table.perPageOptions?.length ? table.perPageOptions : undefined,
      }}
      loading={query.isPending || query.isPlaceholderData}
      message={renderMessage()}
      format={format}
      toolbar={
        tabs || toolbar
          ? context => (
              <>
                {tabs}
                {toolbar?.(context)}
              </>
            )
          : undefined
      }
      {...tableProps}
      {...props}
    />
  )
}
