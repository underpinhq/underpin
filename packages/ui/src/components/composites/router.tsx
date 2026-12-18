"use client"

import { Link, useNavigate, useRouter } from "@tanstack/react-router"
import type { RowData } from "@tanstack/react-table"
import type { ComponentProps } from "react"
import type {
  DataTableSearch,
  DataTableSearchKeys,
  DataTableSearchProps,
} from "../../lib/data-table-search"
import type { DataTableChangeOptions } from "../../lib/data-table-types"
import { parseHref } from "../../lib/href"
import {
  PagedDataTable,
  type PagedDataTableProps,
  PagedDataTableTabs,
  type PagedDataTableTabsProps,
} from "./paged-data-table"

// Keep the optional TanStack Router dependency out of the core table components.

/** Routes table rows through TanStack Router. Pass to `renderRowLink` for route preloading. */
export function RouterRowLink({ href = "", ...props }: ComponentProps<"a">) {
  const router = useRouter()
  // TanStack Router expects a path alone in `to` for route preloading.
  const { pathname, search, hash } = parseHref(href)

  return <Link {...props} to={pathname} search={router.options.parseSearch(search)} hash={hash} />
}

// Preserve unrelated search parameters when the table changes.
function useMergeSearch() {
  const navigate = useNavigate()

  return (next: Record<string, unknown>, { replace }: DataTableChangeOptions) =>
    void navigate({
      to: ".",
      search: (previous: Record<string, unknown>) => ({ ...previous, ...next }),
      replace,
    })
}

/**
 * Syncs `DataTable` state with route search parameters. Page and sort changes add history entries,
 * while corrections and search edits replace them.
 */
export function useDataTableRoute<Keys extends DataTableSearchKeys = {}>(
  table: Pick<DataTableSearch<Keys>, "getProps">,
  search: Record<string, unknown>,
): DataTableSearchProps {
  const onSearchChange = useMergeSearch()

  return table.getProps({ search, onSearchChange })
}

export type RouterPagedDataTableProps<TData extends RowData, Value extends string = string> = Omit<
  PagedDataTableProps<TData, Value>,
  "onSearchChange"
>

/**
 * Connects a paged table and its row links to TanStack Router while preserving other route
 * parameters.
 */
export function RouterPagedDataTable<TData extends RowData, Value extends string = string>(
  props: RouterPagedDataTableProps<TData, Value>,
) {
  const onSearchChange = useMergeSearch()

  return (
    <PagedDataTable renderRowLink={<RouterRowLink />} onSearchChange={onSearchChange} {...props} />
  )
}

export type RouterPagedDataTableTabsProps<Value extends string = string> = Omit<
  PagedDataTableTabsProps<Value>,
  "onSearchChange"
>

/** Renders view tabs for a `RouterPagedDataTable` outside the table, such as in a section header. */
export function RouterPagedDataTableTabs<Value extends string = string>(
  props: RouterPagedDataTableTabsProps<Value>,
) {
  const onSearchChange = useMergeSearch()

  return <PagedDataTableTabs onSearchChange={onSearchChange} {...props} />
}
