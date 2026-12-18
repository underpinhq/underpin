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
  useDataTableCountLabel,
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
}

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

function querySites(search: Record<string, unknown>) {
  const state = TABLE.read(search)
  const query = state.search?.trim().toLowerCase() ?? ""
  const matches = SITES.filter(site => site.name.toLowerCase().includes(query))
  const byView = Object.groupBy(matches, site => site.plan.toLowerCase())
  byView.all = matches
  const counts = Object.fromEntries(
    VIEWS.options.map(({ value }) => [value, byView[value]?.length ?? 0]),
  )

  const view = VIEWS.options.find(option => option.value === search[VIEWS.param])?.value ?? "all"
  const sites = sortSites(byView[view] ?? [], state.sort)
  const perPage = state.perPage ?? 3
  const start = ((state.page ?? 1) - 1) * perPage

  return { items: sites.slice(start, start + perPage), total: sites.length, counts }
}

function SitesPagedTable({
  search: initialSearch,
  onSearchChange,
  query,
  ...props
}: PagedDataTableProps<Site, View>) {
  const [search, setSearch] = useState(initialSearch)
  const data =
    query.data === undefined && !query.isPending && !query.error ? querySites(search) : undefined
  const result = data ? { ...query, data } : query
  const views = props.views && { ...props.views, counts: data?.counts }
  const count = useDataTableCountLabel({
    table: TABLE,
    search,
    query: result,
    scope: ["sites"],
    getCount: sites => data?.counts.all ?? sites.total,
  })

  function changeSearch(next: Record<string, unknown>, options: DataTableChangeOptions) {
    onSearchChange(next, options)
    setSearch(current => ({ ...current, ...next }))
  }

  const table = (
    <PagedDataTable
      {...props}
      views={views}
      search={search}
      query={result}
      onSearchChange={changeSearch}
    />
  )

  if (props.tabs !== "header" || !views) return table

  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        title="Sites"
        count={count}
        tabs={
          <PagedDataTableTabs
            table={props.table}
            search={search}
            views={views}
            format={props.format}
            onSearchChange={changeSearch}
          />
        }
      />
      {table}
    </div>
  )
}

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

/** Changing views resets pagination to the first page. */
export const Views = meta.story({
  args: { views: VIEWS },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("tab", { name: /Churned/ }))
    await expect(await canvas.findByText("No churned sites")).toBeInTheDocument()
  },
})

/** A view with `hideEmpty` leaves its tab out while its count is 0, unless it is selected. */
export const HiddenEmptyView = meta.story({
  args: {
    views: {
      ...VIEWS,
      options: VIEWS.options.map(view =>
        view.value === "churned" ? { ...view, hideEmpty: true } : view,
      ),
    },
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("tab", { name: /Free/ })).toBeVisible()
    await expect(canvas.queryByRole("tab", { name: /Churned/ })).toBeNull()
  },
})

/** The header uses `counts.all` across tabs. Pagination uses the selected tab’s `total`. */
export const HeaderTabs = meta.story({
  args: { views: VIEWS, tabs: "header" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Search sites" }), "o")
    await expect(await canvas.findByRole("heading", { name: "Sites 4 matches" })).toBeVisible()
    await expect(canvas.getByRole("tab", { name: "All 4" })).toBeVisible()
    await expect(canvas.getByRole("tab", { name: "Pro 3" })).toBeVisible()
    await userEvent.click(canvas.getByRole("tab", { name: "Free 1" }))
    await expect(await canvas.findByText("Hooli")).toBeVisible()
    await expect(canvas.getByText(/^Showing/)).toHaveTextContent("Showing 1–1 of 1")
    await expect(canvas.getByRole("heading", { name: "Sites 4 matches" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Clear search" }))
    await expect(await canvas.findByRole("heading", { name: "Sites 8" })).toBeVisible()
    await expect(canvas.getByRole("tab", { name: "Free 3" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
  },
})

/** Selection applies to the current page. */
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

export const Loading = meta.story({ args: { query: { ...IDLE, isPending: true } } })

/** Previous rows stay visible as the next page loads. */
export const LoadingNextPage = meta.story({
  args: {
    query: { ...IDLE, isPlaceholderData: true, data: querySites({}) },
  },
})

export const Empty = meta.story({ args: { query: { ...IDLE, data: { items: [], total: 0 } } } })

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

function RouterSitesTable({
  // The router owns the URL, so omit the default parameters and spy.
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
