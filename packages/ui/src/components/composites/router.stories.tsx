import { useSearch } from "@tanstack/react-router"
import { expect, fn } from "storybook/test"
import { withRouter } from "../../../.storybook/decorators"
import { formatNumber, SITES, type Site } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { createDataTableSearch } from "../../lib/data-table-search"
import { createDataTableColumnHelper } from "../../lib/data-table-state"
import { PlusCircleIcon } from "../../lib/icons"
import { SectionHeader } from "../primitives/section-header"
import { DataTableRowLink } from "./data-table"
import {
  RouterPagedDataTable,
  type RouterPagedDataTableProps,
  RouterPagedDataTableTabs,
  RouterRowLink,
} from "./router"
import { TableCell, TableIdentityCell, TableNumberCell } from "./table"

const helper = createDataTableColumnHelper<Site>()

const COLUMNS = helper.columns([
  helper.accessor("name", {
    header: "Site",
    enableHiding: false,
    cell: ({ row }) => (
      <TableIdentityCell
        title={<DataTableRowLink>{row.original.name}</DataTableRowLink>}
        detail={row.original.domain}
      />
    ),
  }),
  helper.accessor("visitors", {
    header: "Visitors",
    meta: { align: "end", width: "7rem" },
    cell: ({ getValue }) => <TableNumberCell>{formatNumber(getValue())}</TableNumberCell>,
  }),
  helper.accessor("plan", {
    header: "Plan",
    meta: { width: "6rem" },
    cell: ({ getValue }) => <TableCell>{getValue()}</TableCell>,
  }),
])

const TABLE = createDataTableSearch({ perPage: 3, perPageOptions: [3, 5] })

const VIEWS = {
  param: "view",
  label: "Site views",
  options: [
    { value: "all", label: "All" },
    { value: "paid", label: "Paid" },
  ],
} as const

type View = (typeof VIEWS.options)[number]["value"]

function filterSites(view: unknown) {
  return view === "paid" ? SITES.filter(site => site.plan !== "Free") : SITES
}

type SitesTableProps = RouterPagedDataTableProps<Site, View>

function SitesTable({ query, ...props }: SitesTableProps) {
  const search = useSearch({ strict: false })
  const { page = 1, perPage = 3 } = TABLE.read(search)
  const sites = filterSites(search.view)
  const start = (page - 1) * perPage
  const answered = !query.isPending && !query.error

  return (
    <RouterPagedDataTable
      {...props}
      search={search}
      query={{
        ...query,
        data: answered
          ? { items: sites.slice(start, start + perPage), total: sites.length }
          : undefined,
      }}
    />
  )
}

function SitesPage(props: SitesTableProps) {
  const search = useSearch({ strict: false })
  const views = { ...VIEWS, counts: { all: SITES.length, paid: filterSites("paid").length } }

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title="Sites"
        tabs={<RouterPagedDataTableTabs table={TABLE} search={search} views={views} />}
      />
      <SitesTable {...props} views={views} tabs="header" />
    </div>
  )
}

// The `withRouter` decorator supplies an in-memory router.
const meta = preview.meta({
  component: RouterPagedDataTable<Site, View>,
  subcomponents: { RouterPagedDataTableTabs, RouterRowLink },
  decorators: [withRouter],
  args: {
    "aria-label": "Sites",
    columns: COLUMNS,
    table: TABLE,
    // `SitesTable` reads the route’s search parameters, so the required prop can stay empty.
    search: {},
    query: { error: null, isPending: false, isPlaceholderData: false, refetch: fn() },
    getRowId: site => site.id,
    getRowHref: site => `/sites/${site.id}`,
    empty: { icon: <PlusCircleIcon />, title: "No sites yet" },
  },
  render: args => <SitesTable {...args} />,
  parameters: { layout: "padded" },
})

/** Changing pages updates the URL. */
export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("link", { name: "Acme" })).toHaveAttribute(
      "href",
      "/sites/site_1",
    )
    await userEvent.click(canvas.getByRole("button", { name: /next/i }))
    await expect(await canvas.findByRole("link", { name: "Initech" })).toBeInTheDocument()
  },
})

/** The initial URL sets both the page and the page size. */
export const StartingPage = meta.story({
  parameters: { router: { path: "/sites?page=2&perPage=5" } },
})

export const Views = meta.story({
  args: { views: VIEWS },
  play: async ({ canvas, userEvent }) => {
    // The second page holds the last two of five paid sites.
    await userEvent.click(canvas.getByRole("tab", { name: /Paid/ }))
    await userEvent.click(canvas.getByRole("button", { name: /next/i }))
    await expect(await canvas.findByRole("link", { name: "Soylent" })).toBeInTheDocument()
    await expect(canvas.queryByRole("link", { name: "Initech" })).toBeNull()
  },
})

export const HeaderTabs = meta.story({ render: args => <SitesPage {...args} /> })

export const Loading = meta.story({
  args: { query: { error: null, isPending: true, isPlaceholderData: false, refetch: fn() } },
})

export const LoadError = meta.story({
  name: "Error",
  args: {
    query: {
      error: new Error("Network"),
      isPending: false,
      isPlaceholderData: false,
      refetch: fn(),
    },
  },
})
