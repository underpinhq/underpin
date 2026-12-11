import { useSearch } from "@tanstack/react-router"
import { useState } from "react"
import { expect, fn, waitFor } from "storybook/test"
import { withRouter } from "../../.storybook/decorators"
import { formatNumber, SITES, type Site } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { createDataTableSearch } from "../lib/data-table-search"
import { createDataTableColumnHelper, type DataTableSort } from "../lib/data-table-state"
import type { DataTableChangeOptions } from "../lib/data-table-types"
import { PlusCircleIcon } from "../lib/icons"
import { Button } from "./button"
import { DataTableRowLink } from "./data-table"
import {
  DataTableViews,
  PagedDataTable,
  type PagedDataTableProps,
  type PagedDataTableQuery,
  PagedDataTableTabs,
  type PagedDataTableViews,
} from "./paged-data-table"
import { RouterPagedDataTable } from "./router"
import { SearchInput } from "./search-input"
import { SectionHeader } from "./section-header"
import { TableCell, TableIdentityCell, TableNumberCell } from "./table"
import { TableToolbar } from "./table-toolbar"

const helper = createDataTableColumnHelper<Site>()

const COLUMNS = helper.columns([
  helper.accessor("name", {
    header: "Site",
    enableHiding: false,
    meta: { sortable: true },
    cell: ({ row }) => (
      <TableIdentityCell
        title={<DataTableRowLink>{row.original.name}</DataTableRowLink>}
        detail={row.original.domain}
      />
    ),
  }),
  helper.accessor("visitors", {
    header: "Visitors",
    meta: { align: "end", width: "7rem", sortable: "descending" },
    cell: ({ getValue }) => <TableNumberCell>{formatNumber(getValue())}</TableNumberCell>,
  }),
  helper.accessor("plan", {
    header: "Plan",
    meta: { width: "6rem", priority: "medium" },
    cell: ({ getValue }) => <TableCell>{getValue()}</TableCell>,
  }),
])

/** The table's search params: three rows a page, or five, the busiest sites first. */
const TABLE = createDataTableSearch({
  perPageOptions: [3, 5],
  perPage: 3,
  sort: { id: "visitors", desc: true },
})

type View = "all" | "pro" | "free" | "churned"

const VIEWS: PagedDataTableViews<View> = {
  param: "view",
  label: "Plans",
  options: [
    { value: "all", label: "All" },
    { value: "pro", label: "Pro" },
    { value: "free", label: "Free" },
    {
      value: "churned",
      label: "Churned",
      tone: "warning",
      empty: { title: "No churned sites", description: "Every site is still on a plan." },
    },
  ],
  counts: { all: 8, pro: 3, free: 3, churned: 0 },
}

/** A query that has not answered yet, and that each story's state builds on. */
const IDLE: PagedDataTableQuery<Site> = {
  error: null,
  isPending: false,
  isPlaceholderData: false,
  refetch: fn(),
}

function sortSites(sites: Site[], sort: DataTableSort | undefined) {
  if (!sort) return sites
  const direction = sort.desc ? -1 : 1

  return sites.toSorted(
    (left, right) =>
      direction *
      (sort.id === "visitors"
        ? left.visitors - right.visitors
        : left.name.localeCompare(right.name)),
  )
}

/** No site has churned, so that view is always empty. */
function isInView(site: Site, view: unknown) {
  if (view === "churned") return false
  if (view === "pro" || view === "free") return site.plan.toLowerCase() === view
  return true
}

/** Answers a page of `SITES` for the search params, as the API behind a product's table would. */
function querySites(search: Record<string, unknown>): PagedDataTableQuery<Site>["data"] {
  const state = TABLE.read(search)
  const query = state.search?.toLowerCase() ?? ""
  const matches = sortSites(
    SITES.filter(site => site.name.toLowerCase().includes(query) && isInView(site, search.view)),
    state.sort,
  )
  const perPage = state.perPage ?? 3
  const start = ((state.page ?? 1) - 1) * perPage

  return { items: matches.slice(start, start + perPage), total: matches.length }
}

/**
 * Holds the search params as a product's URL does, and answers the query from them, unless the
 * story's `query` is loading, failed or carries its own rows.
 */
function SitesPagedTable({
  search: initialSearch,
  onSearchChange,
  query,
  ...props
}: PagedDataTableProps<Site, View>) {
  const [search, setSearch] = useState(initialSearch)
  const answered = query.data === undefined && !query.isPending && !query.error

  function changeSearch(next: Record<string, unknown>, options: DataTableChangeOptions) {
    onSearchChange(next, options)
    setSearch(current => ({ ...current, ...next }))
  }

  const table = (
    <PagedDataTable
      {...props}
      search={search}
      query={answered ? { ...query, data: querySites(search) } : query}
      onSearchChange={changeSearch}
    />
  )

  if (props.tabs !== "header" || !props.views) return table

  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        title="Sites"
        tabs={
          <PagedDataTableTabs
            table={props.table}
            search={search}
            views={props.views}
            format={props.format}
            onSearchChange={changeSearch}
          />
        }
      />
      {table}
    </div>
  )
}

/** Each story renders through `SitesPagedTable`, so paging, sorting and search respond. */
const meta = preview.meta({
  component: PagedDataTable<Site, View>,
  subcomponents: { PagedDataTableTabs, DataTableViews },
  args: {
    "aria-label": "Sites",
    columns: COLUMNS,
    getRowId: site => site.id,
    getRowLabel: site => site.name,
    format: formatNumber,
    table: TABLE,
    search: {},
    onSearchChange: fn(),
    query: IDLE,
    empty: {
      icon: <PlusCircleIcon />,
      title: "No sites yet",
      description: "Add a site to start collecting visits.",
      action: <Button size="sm">New site</Button>,
    },
    filtered: { hint: "Try another name." },
    toolbar: ({ state, setState }) => (
      <TableToolbar
        search={
          <SearchInput
            aria-label="Search sites"
            placeholder="Search sites"
            value={state.search ?? ""}
            onValueChange={search => setState({ search })}
          />
        }
      />
    ),
  },
  render: args => <SitesPagedTable {...args} />,
  parameters: { layout: "padded" },
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Next page" }))
    await expect(args.onSearchChange).toHaveBeenCalledWith(expect.objectContaining({ page: 2 }), {
      replace: false,
    })
    await expect(canvas.getByText(/^Page/)).toHaveTextContent("Page 2 of 3")
  },
})

/** View tabs above the toolbar, each with its count. A new view goes back to page 1. */
export const Views = meta.story({
  args: { views: VIEWS },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("tab", { name: /Churned/ }))
    await expect(await canvas.findByText("No churned sites")).toBeInTheDocument()
  },
})

/**
 * The view tabs in the page's `SectionHeader` through `PagedDataTableTabs`, so they pin with the
 * title. The table still reads the view for its empty and filtered messages.
 */
export const HeaderTabs = meta.story({
  args: { views: VIEWS, tabs: "header" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("tab", { name: /Churned/ }))
    await expect(await canvas.findByText("No churned sites")).toBeInTheDocument()
  },
})

/** Selected rows of the current page, with the bulk action bar. */
export const Selection = meta.story({
  args: {
    enableRowSelection: true,
    bulkActions: () => (
      <Button variant="ghost" size="sm">
        Archive
      </Button>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("checkbox", { name: "Select Acme" }))
    const clear = canvas.getByRole("button", { name: "Clear selection" })
    await waitFor(() => expect(clear).toBeVisible())
  },
})

/** A first load: five skeleton rows. */
export const Loading = meta.story({ args: { query: { ...IDLE, isPending: true } } })

/** The old rows dim while the next page loads. */
export const LoadingNextPage = meta.story({
  args: {
    query: { ...IDLE, isPlaceholderData: true, data: querySites({}) },
  },
})

export const Empty = meta.story({ args: { query: { ...IDLE, data: { items: [], total: 0 } } } })

/** A search that matches nothing offers to clear it. */
export const Filtered = meta.story({
  args: { search: { query: "zzz" } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Clear filters" }))
    await expect(await canvas.findByText("Acme")).toBeInTheDocument()
  },
})

export const ErrorState = meta.story({
  name: "Error",
  args: { query: { ...IDLE, error: new Error("The request failed") } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }))
    await expect(args.query.refetch).toHaveBeenCalledOnce()
  },
})

/** A failed page with the table's own words for the message and the retry. */
export const CustomError = ErrorState.extend({
  name: "Custom error",
  args: {
    error: {
      title: "The sites did not load",
      description: "The analytics API did not answer. Your data is safe.",
      retryLabel: "Load again",
    },
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("The sites did not load")
    await userEvent.click(canvas.getByRole("button", { name: "Load again" }))
    await expect(args.query.refetch).toHaveBeenCalledOnce()
  },
})

/**
 * Bound to TanStack Router's search params through `RouterPagedDataTable`, from the shared
 * `withRouter` decorator, starting on page 2.
 */
function RouterSitesTable({
  // The router writes the URL itself, so the meta's spy and starting params stay out.
  onSearchChange: _onSearchChange,
  search: _search,
  ...props
}: PagedDataTableProps<Site, View>) {
  const search: Record<string, unknown> = useSearch({ strict: false })

  return (
    <RouterPagedDataTable
      {...props}
      search={search}
      getRowHref={site => `/sites/${site.id}`}
      query={{ ...IDLE, data: querySites(search) }}
    />
  )
}

export const InRouter = meta.story({
  name: "Router",
  decorators: [withRouter],
  parameters: { router: { path: "/?page=2" } },
  render: args => <RouterSitesTable {...args} />,
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText(/^Page/)).toHaveTextContent("Page 2 of 3")
    await userEvent.click(canvas.getByRole("button", { name: "Next page" }))
    await waitFor(() => expect(canvas.getByText(/^Page/)).toHaveTextContent("Page 3 of 3"))
  },
})
