import { useState } from "react"
import { expect, fn, waitFor } from "storybook/test"
import { withRouter } from "../../.storybook/decorators"
import { formatNumber, SITES, type Site } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import {
  createDataTableColumnHelper,
  type DataTableSort,
  type DataTableState,
} from "../lib/data-table-state"
import { PlusCircleIcon } from "../lib/icons"
import { Button } from "./button"
import { DataTable, DataTableRowLink, type DataTableProps } from "./data-table"
import { RouterRowLink } from "./router"
import { SearchInput } from "./search-input"
import { TableCell, TableIdentityCell, TableMessage, TableNumberCell } from "./table"
import { TableToolbar } from "./table-toolbar"

const helper = createDataTableColumnHelper<Site>()

/**
 * The site columns. A compact row holds one line, so its name column leaves out the domain.
 */
function createColumns({ detail }: { detail: boolean }) {
  return helper.columns([
    helper.accessor("name", {
      header: "Site",
      enableHiding: false,
      meta: { sortable: true },
      cell: ({ row }) => (
        <TableIdentityCell
          title={<DataTableRowLink>{row.original.name}</DataTableRowLink>}
          detail={detail && row.original.domain}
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
}

const COLUMNS = createColumns({ detail: true })
const COMPACT_COLUMNS = createColumns({ detail: false })

function getSiteId(site: Site) {
  return site.id
}

function getSiteName(site: Site) {
  return site.name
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

/**
 * Owns the table's state as a product's route does, and searches, sorts and pages the rows in
 * `data` by it as a server would.
 */
function SitesTable({ state: initialState = {}, data, ...props }: DataTableProps<Site>) {
  const [state, setState] = useState<DataTableState>(initialState)
  const query = state.search?.toLowerCase() ?? ""
  const matches = sortSites(
    data.filter(site => site.name.toLowerCase().includes(query)),
    state.sort,
  )
  const start = ((state.page ?? 1) - 1) * (state.perPage ?? matches.length)
  const rows = state.perPage ? matches.slice(start, start + state.perPage) : matches

  return (
    <DataTable
      {...props}
      data={rows}
      state={state}
      onStateChange={setState}
      pagination={
        props.pagination?.type === "pages"
          ? { ...props.pagination, total: matches.length }
          : props.pagination
      }
    />
  )
}

/**
 * Each story renders through `SitesTable`, so sorting, search and paging respond as they do in a
 * product.
 */
const meta = preview.meta({
  component: DataTable<Site>,
  args: {
    "aria-label": "Sites",
    columns: COLUMNS,
    data: SITES,
    getRowId: getSiteId,
    getRowLabel: getSiteName,
    format: formatNumber,
  },
  render: args => <SitesTable {...args} />,
  parameters: { layout: "padded" },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    // Visitors sorts descending first, so the second click puts the smallest site on top.
    await userEvent.click(canvas.getByRole("button", { name: "Visitors" }))
    await userEvent.click(canvas.getByRole("button", { name: "Visitors" }))
    const [, first] = canvas.getAllByRole("row")
    await expect(first).toHaveTextContent("Vandelay")
  },
})

export const Compact = meta.story({ args: { size: "compact", columns: COMPACT_COLUMNS } })

export const Paged = meta.story({
  args: {
    state: { page: 1, perPage: 3 },
    pagination: { type: "pages", total: SITES.length, perPageOptions: [3, 5] },
  },
})

export const Selection = meta.story({
  args: {
    enableRowSelection: site => !site.archived,
    isRowInactive: site => site.archived === true,
    bulkActions: () => (
      <Button variant="secondary" size="sm">
        Archive
      </Button>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const checkbox = canvas.getByRole("checkbox", { name: "Select Acme" })
    await userEvent.click(checkbox)
    await expect(checkbox).toBeChecked()
    // The bulk action bar slides in, so it is visible once its entry animation ends.
    const clear = canvas.getByRole("button", { name: "Clear selection" })
    await waitFor(() => expect(clear).toBeVisible())
  },
})

export const WithToolbar = meta.story({
  args: {
    toolbar: ({ state, setState, columnPicker }) => (
      <TableToolbar
        search={
          <SearchInput
            aria-label="Search sites"
            placeholder="Search sites"
            value={state.search ?? ""}
            onValueChange={search => setState({ search })}
          />
        }
        end={columnPicker}
      />
    ),
  },
})

/** Row links through TanStack Router, from the shared `withRouter` decorator. */
export const RowLinks = meta.story({
  decorators: [withRouter],
  args: {
    getRowHref: site => `/sites/${site.id}`,
    renderRowLink: <RouterRowLink />,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Acme" })).toHaveAttribute(
      "href",
      "/sites/site_1",
    )
  },
})

export const Loading = meta.story({ args: { data: [], loading: true } })

export const Empty = meta.story({
  args: {
    data: [],
    message: (
      <TableMessage
        kind="empty"
        icon={<PlusCircleIcon />}
        title="No sites yet"
        description="Add a site to start collecting visits."
        action={<Button size="sm">New site</Button>}
      />
    ),
  },
})

export const ErrorState = meta.story({
  name: "Error",
  args: {
    data: [],
    message: (
      <TableMessage
        kind="error"
        title="The sites did not load"
        description="Check your connection and try again."
        onRetry={fn()}
      />
    ),
  },
})

/** Rows that load as the table's end scrolls into view, while the next batch loads. */
export const Infinite = meta.story({
  args: {
    data: SITES.slice(0, 5),
    pagination: { type: "infinite", hasMore: true, isLoadingMore: true, onLoadMore: fn() },
  },
})

/** Every batch is in. */
export const InfiniteEnd = Infinite.extend({
  args: {
    pagination: { type: "infinite", hasMore: false, isLoadingMore: false, onLoadMore: fn() },
  },
})

/** The same rows with no column names, for a list of records. */
export const List = meta.story({ args: { layout: "list" } })

/** No card, for a table inside another card or a dialog. */
export const Flush = meta.story({ args: { variant: "flush" } })

/** A later request keeps the rows and dims them until the new ones land. */
export const Reloading = meta.story({ args: { loading: true } })
