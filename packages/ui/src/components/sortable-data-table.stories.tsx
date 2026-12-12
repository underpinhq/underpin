import { useState } from "react"
import { expect, fn } from "storybook/test"
import { formatNumber, SITES, type Site } from "../../.storybook/fixtures"
import { expectOpen } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import { createDataTableColumnHelper } from "../lib/data-table-state"
import { PlusCircleIcon } from "../lib/icons"
import { matchesMedia } from "../lib/media"
import { Button } from "./button"
import { createDataTableActionsColumn, DataTableRowLink } from "./data-table"
import { MenuItem } from "./menu"
import {
  DataTableDragHandle,
  SortableDataTable,
  type SortableDataTableProps,
} from "./sortable-data-table"
import {
  TableActionsMenu,
  TableCell,
  TableIdentityCell,
  TableMessage,
  TableNumberCell,
} from "./table"

const helper = createDataTableColumnHelper<Site>()

const COLUMNS = helper.columns([
  helper.accessor("name", {
    header: "Site",
    enableHiding: false,
    cell: ({ row }) => (
      <TableIdentityCell
        leading={<DataTableDragHandle />}
        title={<DataTableRowLink>{row.original.name}</DataTableRowLink>}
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
    meta: { width: "6rem", priority: "medium" },
    cell: ({ getValue }) => <TableCell>{getValue()}</TableCell>,
  }),
])

const ROWS = SITES.slice(0, 5)

function getSiteId(site: Site) {
  return site.id
}

function getSiteName(site: Site) {
  return site.name
}

function SortableSites({ data: initialData, onMove, ...props }: SortableDataTableProps<Site>) {
  const [data, setData] = useState(initialData)

  function move(from: number, to: number) {
    onMove(from, to)
    setData(current => {
      const next = [...current]
      const [row] = next.splice(from, 1)
      if (row) next.splice(to, 0, row)
      return next
    })
  }

  return <SortableDataTable {...props} data={data} onMove={move} />
}

const meta = preview.meta({
  component: SortableDataTable<Site>,
  subcomponents: { DataTableDragHandle },
  args: {
    "aria-label": "Sites",
    noun: "site",
    columns: COLUMNS,
    data: ROWS,
    getRowId: getSiteId,
    getRowLabel: getSiteName,
    getRowHref: site => `#${site.id}`,
    onMove: fn(),
  },
  render: args => <SortableSites {...args} />,
  parameters: { layout: "padded" },
})

/** Focus the handle and use the arrow keys to move a row. */
export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    canvas.getByRole("button", { name: "Reorder Acme" }).focus()
    await userEvent.keyboard("{ArrowDown}")
    await expect(args.onMove).toHaveBeenCalledWith(0, 1)
    const [, first] = canvas.getAllByRole("row")
    await expect(first).toHaveTextContent("Northwind")
  },
})

export const RowActions = Default.extend({
  args: {
    columns: helper.columns([
      ...COLUMNS,
      createDataTableActionsColumn<Site>(site => (
        <TableActionsMenu label={`Actions for ${site.name}`}>
          <MenuItem>Rename</MenuItem>
        </TableActionsMenu>
      )),
    ]),
  },
  play: async context => {
    const { args, canvas, userEvent } = context
    const trigger = canvas.getByRole("button", { name: "Actions for Acme" })
    trigger.focus()
    await userEvent.keyboard("{ArrowDown}")
    await expectOpen("menu", "Actions for Acme")
    await expect(args.onMove).not.toHaveBeenCalled()
    await userEvent.keyboard("{Escape}")
    await Default.play(context)
  },
})

/** Compact rows keep a full touch target for each handle. */
export const Compact = meta.story({
  args: { size: "compact" },
  play: async ({ canvas }) => {
    const [, first] = canvas.getAllByRole("row")
    if (!first) throw new Error("Missing first row")
    const row = first.getBoundingClientRect()
    const grip = canvas.getByRole("button", { name: "Reorder Acme" }).getBoundingClientRect()
    await expect(row.height).toBe(matchesMedia("(pointer: coarse)") ? 44 : 32)
    await expect(grip.top).toBeGreaterThanOrEqual(row.top)
    await expect(grip.bottom).toBeLessThanOrEqual(row.bottom)
  },
})

/** Handles also appear when a row has keyboard focus. */
export const HandlesOnHover = meta.story({ args: { handleVisibility: "hover" } })

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ args, canvas, userEvent }) => {
    canvas.getByRole("button", { name: "Reorder Acme" }).focus()
    await userEvent.keyboard("{ArrowDown}")
    await expect(args.onMove).not.toHaveBeenCalled()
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
