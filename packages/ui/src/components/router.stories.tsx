import { useSearch } from "@tanstack/react-router"
import { expect, fn } from "storybook/test"
import { withRouter } from "../../.storybook/decorators"
import { formatNumber, SITES, type Site } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { createDataTableSearch } from "../lib/data-table-search"
import { createDataTableColumnHelper } from "../lib/data-table-state"
import { PlusCircleIcon } from "../lib/icons"
import { DataTableRowLink } from "./data-table"
import {
  RouterPagedDataTable,
  type RouterPagedDataTableProps,
  RouterPagedDataTableTabs,
  RouterRowLink,
} from "./router"
import { SectionHeader } from "./section-header"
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

/** The table's params: three sites a page, or five. */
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

/** The sites a view holds. */
function filterSites(view: unknown) {
  return view === "paid" ? SITES.filter(site => site.plan !== "Free") : SITES
}

type SitesTableProps = RouterPagedDataTableProps<Site, View>

/**
 * A route's table: reads the URL the story's router holds, and pages the fixed sites by it as a
 * server would, so a click on the pager changes the URL and the rows together.
 */
function SitesTable(props: SitesTableProps) {
  const search = useSearch({ strict: false })
  const { page = 1, perPage = 3 } = TABLE.read(search)
  const sites = filterSites(search.view)
  const start = (page - 1) * perPage

  return (
    <RouterPagedDataTable
      {...props}
      search={search}
      query={{
        ...props.query,
        data: { items: sites.slice(start, start + perPage), total: sites.length },
      }}
    />
  )
}

/** The view tabs in the page's header, kept in the same URL as the table. */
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

/**
 * The TanStack Router bindings render inside the shared `withRouter` decorator, which holds a
 * router in memory, so a story's URL never touches the Storybook frame's.
 */
const meta = preview.meta({
  component: RouterPagedDataTable<Site, View>,
  subcomponents: { RouterPagedDataTableTabs, RouterRowLink },
  decorators: [withRouter],
  args: {
    "aria-label": "Sites",
    columns: COLUMNS,
    table: TABLE,
    // The story's route supplies the search params and the page of rows.
    search: {},
    query: { error: null, isPending: false, isPlaceholderData: false, refetch: fn() },
    getRowId: site => site.id,
    getRowHref: site => `/sites/${site.id}`,
    empty: { icon: <PlusCircleIcon />, title: "No sites yet" },
  },
  render: args => <SitesTable {...args} />,
  parameters: { layout: "padded" },
})

/** The pager writes the page to the URL, and the rows follow it. */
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

/** The URL the page opens at picks the page and its size. */
export const StartingPage = meta.story({
  parameters: { router: { path: "/sites?page=2&perPage=5" } },
})

export const Views = meta.story({
  args: { views: VIEWS },
  play: async ({ canvas, userEvent }) => {
    // Five sites are paid, so their second page holds the last two of them.
    await userEvent.click(canvas.getByRole("tab", { name: /Paid/ }))
    await userEvent.click(canvas.getByRole("button", { name: /next/i }))
    await expect(await canvas.findByRole("link", { name: "Soylent" })).toBeInTheDocument()
    await expect(canvas.queryByRole("link", { name: "Initech" })).toBeNull()
  },
})

/** The view tabs drawn in the page's header, through `RouterPagedDataTableTabs`. */
export const HeaderTabs = meta.story({ render: args => <SitesPage {...args} /> })
