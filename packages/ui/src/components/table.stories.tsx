import { useState } from "react"
import { expect, fn } from "storybook/test"
import { formatNumber, SITES, type Site } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { PlusCircleIcon } from "../lib/icons"
import { Avatar } from "./avatar"
import { Badge } from "./badge"
import { Button } from "./button"
import { MenuItem } from "./menu"
import { Pagination } from "./pagination"
import { RelativeTime } from "./relative-time"
import {
  Table,
  TableActionsCell,
  TableActionsMenu,
  TableBadgeCell,
  TableBody,
  TableCell,
  TableCheckboxCell,
  type TableColumn,
  TableColumnScope,
  TableCountryCell,
  TableDateCell,
  TableGroupHeader,
  TableHead,
  TableHeader,
  TableIdentityCell,
  TableMessage,
  TableMeterCell,
  TableMonoCell,
  TableNumberCell,
  TablePersonCell,
  TableRow,
  TableRowLink,
  TableSkeletonRow,
  TableSparklineCell,
  TableTagsCell,
} from "./table"

/** The site columns: the name, the visitors and the plan, which gives way first. */
const COLUMNS: TableColumn[] = [
  { width: "minmax(0,1fr)" },
  { width: "7rem", align: "end" },
  { width: "6rem", priority: "medium" },
]

const PLAN_TONES = { Free: "neutral", Pro: "brand", Team: "success" } as const

function SiteRow({ site, selected }: { site: Site; selected?: boolean }) {
  return (
    <TableRow selected={selected} inactive={site.archived}>
      <TableIdentityCell
        title={<TableRowLink href={`#${site.id}`}>{site.name}</TableRowLink>}
        detail={site.domain}
      />
      <TableNumberCell>{formatNumber(site.visitors)}</TableNumberCell>
      <TableCell priority="medium">{site.plan}</TableCell>
    </TableRow>
  )
}

function SiteHeader() {
  return (
    <TableHeader>
      <TableHead>Site</TableHead>
      <TableHead align="end">Visitors</TableHead>
      <TableHead priority="medium">Plan</TableHead>
    </TableHeader>
  )
}

/**
 * `Table` is the presentational grid that `DataTable` builds on: each story composes its parts
 * by hand, as a product does for a table with no state to page or sort.
 */
const meta = preview.meta({
  component: Table,
  subcomponents: {
    TableHeader,
    TableBody,
    TableRow,
    TableHead,
    TableCell,
    TableIdentityCell,
    TableNumberCell,
    TableDateCell,
    TableBadgeCell,
    TableTagsCell,
    TableSparklineCell,
    TableMeterCell,
    TableCountryCell,
    TableMonoCell,
    TablePersonCell,
    TableCheckboxCell,
    TableActionsCell,
    TableColumnScope,
    TableGroupHeader,
    TableSkeletonRow,
    TableMessage,
  },
  args: { "aria-label": "Sites", columns: COLUMNS },
  parameters: { layout: "padded" },
})

export const Default = meta.story({
  render: args => (
    <Table {...args}>
      <SiteHeader />
      <TableBody>
        {SITES.slice(0, 5).map(site => (
          <SiteRow key={site.id} site={site} />
        ))}
      </TableBody>
    </Table>
  ),
})

/** A flush table drops the card, for a table inside another card or a dialog. */
export const Flush = Default.extend({ args: { variant: "flush" } })

/** A list draws the same rows with no column names, for records such as members or keys. */
export const List = meta.story({
  args: { layout: "list" },
  render: args => (
    <Table {...args}>
      <TableBody>
        {SITES.slice(0, 4).map(site => (
          <SiteRow key={site.id} site={site} />
        ))}
      </TableBody>
    </Table>
  ),
})

/** The three row heights: compact for a feed, default for one line, identity for two. */
export const Sizes = meta.story({
  render: args => (
    <Table {...args}>
      <SiteHeader />
      <TableBody>
        {(["compact", "default", "identity"] as const).map(size => (
          <TableRow key={size} size={size}>
            <TableIdentityCell title="Acme" detail={size === "identity" && "acme.com"} />
            <TableNumberCell>{formatNumber(184_210)}</TableNumberCell>
            <TableCell priority="medium">{size}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
})

const CELL_COLUMNS: TableColumn[] = [
  { width: "minmax(0,1fr)" },
  { width: "6rem" },
  { width: "9rem" },
  { width: "8rem" },
  { width: "10rem" },
  { width: "7rem" },
  { width: "9rem" },
  { width: "9rem" },
  { width: "6rem" },
  { width: "3rem", skeleton: false },
]

const TRAFFIC = [12, 18, 14, 22, 19, 27, 31, 26, 34, 38]

const USAGE = [8_240, 9_480, 1_200]

/** Every cell type, one column each, on rows that open a record. */
export const CellTypes = meta.story({
  args: { columns: CELL_COLUMNS },
  render: args => (
    <Table {...args}>
      <TableHeader>
        <TableHead>Site</TableHead>
        <TableHead>Plan</TableHead>
        <TableHead>Tags</TableHead>
        <TableHead>Traffic</TableHead>
        <TableHead>Usage</TableHead>
        <TableHead>Country</TableHead>
        <TableHead>Key</TableHead>
        <TableHead>Owner</TableHead>
        <TableHead>Updated</TableHead>
        <TableHead>
          <span className="sr-only">Actions</span>
        </TableHead>
      </TableHeader>
      <TableBody>
        {SITES.slice(0, 3).map((site, index) => (
          <TableRow key={site.id} size="identity">
            <TableIdentityCell
              leading={<Avatar name={site.name} shape="square" size="lg" />}
              title={<TableRowLink href={`#${site.id}`}>{site.name}</TableRowLink>}
              detail={site.domain}
            />
            <TableBadgeCell>
              <Badge tone={PLAN_TONES[site.plan]}>{site.plan}</Badge>
            </TableBadgeCell>
            <TableTagsCell
              tags={["Marketing", "Docs", "Shop"].slice(index).map(tag => (
                <Badge key={tag} variant="outline">
                  {tag}
                </Badge>
              ))}
            />
            <TableSparklineCell data={TRAFFIC.map(value => value * (index + 1))} />
            <TableMeterCell
              value={USAGE[index] ?? 0}
              max={10_000}
              label={`${formatNumber(USAGE[index] ?? 0)} / 10k`}
            />
            <TableCountryCell flag={<span aria-hidden>🇵🇱</span>} name="Poland" />
            <TableMonoCell value={`sk_live_${site.id}`} copy />
            <TablePersonCell
              avatar={<Avatar name="Ada Lovelace" size="sm" />}
              name="Ada Lovelace"
            />
            <TableDateCell>
              <RelativeTime date={new Date(Date.UTC(2026, 2, 1 - index, 9))} />
            </TableDateCell>
            <TableActionsCell>
              <TableActionsMenu label={`Actions for ${site.name}`}>
                <MenuItem>Rename</MenuItem>
                <MenuItem>Archive</MenuItem>
              </TableActionsMenu>
            </TableActionsCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
})

/** A meter as a ring, for a narrow column, and in each tone. */
export const Meters = meta.story({
  args: { columns: [{ width: "minmax(0,1fr)" }, { width: "12rem" }] },
  render: args => (
    <Table {...args}>
      <TableHeader>
        <TableHead>Meter</TableHead>
        <TableHead>Usage</TableHead>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Bar</TableCell>
          <TableMeterCell value={4_200} max={10_000} label="4,200 of 10,000" />
        </TableRow>
        <TableRow>
          <TableCell>Bar past 90%</TableCell>
          <TableMeterCell value={9_480} max={10_000} label="9,480 of 10,000" />
        </TableRow>
        <TableRow>
          <TableCell>Ring</TableCell>
          <TableMeterCell layout="ring" value={35_500} max={657_200} label="35.5k of 657.2k" />
        </TableRow>
        <TableRow>
          <TableCell>Danger</TableCell>
          <TableMeterCell tone="danger" value={10_000} max={10_000} label="Locked" />
        </TableRow>
      </TableBody>
    </Table>
  ),
})

/**
 * Cells rendered by code that knows nothing of their column take its `align` and `priority`
 * from a `TableColumnScope`, as a `DataTable` column's `cell` does. Here the visitors and plan
 * cells set neither, and the scope ends-aligns the figure and hides the plan below 672px.
 */
export const ColumnScope = meta.story({
  render: args => (
    <Table {...args}>
      <SiteHeader />
      <TableBody>
        {SITES.slice(0, 3).map(site => (
          <TableRow key={site.id}>
            <TableIdentityCell title={site.name} detail={site.domain} />
            <TableColumnScope align="end">
              <TableNumberCell>{formatNumber(site.visitors)}</TableNumberCell>
            </TableColumnScope>
            <TableColumnScope priority="medium">
              <TableCell>{site.plan}</TableCell>
            </TableColumnScope>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("cell", { name: "Team" })).toHaveAttribute(
      "data-priority",
      "medium",
    )
  },
})

/** A sortable column is a button with the arrow of its order. The story holds the order. */
function SortedTable(args: Parameters<typeof Table>[0]) {
  const [sort, setSort] = useState<"none" | "descending" | "ascending">("none")
  const sites = SITES.slice(0, 5).toSorted((left, right) =>
    sort === "none"
      ? 0
      : sort === "descending"
        ? right.visitors - left.visitors
        : left.visitors - right.visitors,
  )

  return (
    <Table {...args}>
      <TableHeader>
        <TableHead>Site</TableHead>
        <TableHead
          align="end"
          sort={sort}
          onSort={() => setSort(sort === "descending" ? "ascending" : "descending")}
        >
          Visitors
        </TableHead>
        <TableHead priority="medium">Plan</TableHead>
      </TableHeader>
      <TableBody>
        {sites.map(site => (
          <SiteRow key={site.id} site={site} />
        ))}
      </TableBody>
    </Table>
  )
}

export const Sorted = meta.story({
  render: args => <SortedTable {...args} />,
  play: async ({ canvas, userEvent }) => {
    const head = canvas.getByRole("columnheader", { name: "Visitors" })
    const trigger = canvas.getByRole("button", { name: "Visitors" })
    const label = canvas.getByText("Visitors")
    const start = label.getBoundingClientRect().left
    await expect(trigger.offsetHeight).toBe(36)
    await expect(head).toHaveAttribute("aria-sort", "none")
    trigger.focus()
    await expect(trigger.querySelector("svg")).toBeVisible()
    await userEvent.click(trigger)
    await expect(head).toHaveAttribute("aria-sort", "descending")
    await expect(label.getBoundingClientRect().left).toBe(start)
    await userEvent.click(canvas.getByRole("button", { name: "Visitors" }))
    await expect(head).toHaveAttribute("aria-sort", "ascending")
    await expect(label.getBoundingClientRect().left).toBe(start)
  },
})

const SELECTION_COLUMNS: TableColumn[] = [{ width: "2.25rem", skeleton: false }, ...COLUMNS]

/** Selected rows take a fill, and an archived row fades all but its checkbox. */
export const Selection = meta.story({
  args: { columns: SELECTION_COLUMNS },
  render: args => (
    <Table {...args}>
      <TableHeader>
        <TableCheckboxCell header label="Select all" indeterminate />
        <TableHead>Site</TableHead>
        <TableHead align="end">Visitors</TableHead>
        <TableHead priority="medium">Plan</TableHead>
      </TableHeader>
      <TableBody>
        {[...SITES.slice(0, 3), ...SITES.filter(site => site.archived)].map((site, index) => (
          <TableRow key={site.id} selected={index < 2} inactive={site.archived}>
            <TableCheckboxCell
              label={`Select ${site.name}`}
              checked={index < 2}
              disabled={site.archived}
            />
            <TableIdentityCell title={site.name} detail={site.domain} />
            <TableNumberCell>{formatNumber(site.visitors)}</TableNumberCell>
            <TableCell priority="medium">{site.plan}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
})

/** A body per run of rows, each opening with a heading that sticks while its rows show. */
export const Groups = meta.story({
  render: args => (
    <Table {...args}>
      <SiteHeader />
      {(["Team", "Pro", "Free"] as const).map(plan => (
        <TableBody key={plan}>
          <TableGroupHeader>{plan}</TableGroupHeader>
          {SITES.filter(site => site.plan === plan).map(site => (
            <SiteRow key={site.id} site={site} />
          ))}
        </TableBody>
      ))}
    </Table>
  ),
})

/** The paged footer band under the rows. */
export const WithFooter = meta.story({
  args: {
    footer: <Pagination page={1} pageCount={3} perPage={3} total={8} onPageChange={fn()} />,
  },
  render: args => (
    <Table {...args}>
      <SiteHeader />
      <TableBody>
        {SITES.slice(0, 3).map(site => (
          <SiteRow key={site.id} site={site} />
        ))}
      </TableBody>
    </Table>
  ),
})

/** Five skeleton rows on a first load, one stand-in per column. */
export const Loading = meta.story({
  render: args => (
    <Table {...args}>
      <SiteHeader />
      <TableBody>
        {[0, 1, 2, 3, 4].map(index => (
          <TableSkeletonRow key={index} index={index} size="identity" />
        ))}
      </TableBody>
    </Table>
  ),
})

export const Empty = meta.story({
  render: args => (
    <Table {...args}>
      <SiteHeader />
      <TableBody>
        <TableMessage
          kind="empty"
          icon={<PlusCircleIcon />}
          title="No sites yet"
          description="Add a site to start collecting visits."
          action={<Button size="sm">New site</Button>}
        />
      </TableBody>
    </Table>
  ),
})

export const Filtered = meta.story({
  render: args => (
    <Table {...args}>
      <SiteHeader />
      <TableBody>
        <TableMessage
          kind="filtered"
          title="Nothing matches"
          description="Try another name or domain."
          action={
            <Button variant="secondary" size="sm">
              Clear filters
            </Button>
          }
        />
      </TableBody>
    </Table>
  ),
})

const onRetry = fn()

export const ErrorState = meta.story({
  name: "Error",
  render: args => (
    <Table {...args}>
      <SiteHeader />
      <TableBody>
        <TableMessage
          kind="error"
          title="The sites did not load"
          description="Check your connection and try again."
          onRetry={onRetry}
        />
      </TableBody>
    </Table>
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("The sites did not load")
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }))
    await expect(onRetry).toHaveBeenCalledOnce()
  },
})

/** When the plan disappears, the name, its placeholder and the page count still line up. */
export const HiddenFirstColumn = meta.story({
  args: {
    columns: [{ width: "6rem", priority: "medium" }, { width: "1fr" }],
    footer: <Pagination page={1} pageCount={1} perPage={10} total={2} onPageChange={fn()} />,
  },
  render: args => (
    <div className="max-w-96">
      <Table {...args}>
        <TableHeader>
          <TableHead priority="medium">Plan</TableHead>
          <TableHead>Site</TableHead>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell priority="medium">Pro</TableCell>
            <TableCell>Acme</TableCell>
          </TableRow>
          <TableSkeletonRow />
        </TableBody>
      </Table>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const footer = canvasElement.querySelector("p")
    const skeleton = canvasElement.querySelector("tr[aria-hidden] > :last-child")
    if (!skeleton || !footer) throw new Error("Missing skeleton or page count")
    const header = canvas.getByRole("columnheader", { name: "Site" })
    const cell = canvas.getByRole("cell", { name: "Acme" })
    const inset = footer.getBoundingClientRect().left - header.getBoundingClientRect().left
    for (const part of [header, cell, skeleton]) {
      await expect(getComputedStyle(part).paddingInlineStart).toBe(`${inset}px`)
    }
  },
})
