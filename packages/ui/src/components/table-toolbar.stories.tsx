import { useState } from "react"
import { expect, fn, screen, waitFor } from "storybook/test"
import { expectOpen } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import { Button } from "./button"
import { MenuItem } from "./menu"
import { SearchInput } from "./search-input"
import {
  TableFacetFilter,
  type TableFacetOption,
  TableFilterChip,
  TableToolbar,
} from "./table-toolbar"

const PLANS: TableFacetOption[] = [
  { value: "free", label: "Free" },
  { value: "pro", label: "Pro" },
  { value: "team", label: "Team" },
]

const REGIONS: TableFacetOption[] = [
  { value: "eu", label: "Europe" },
  { value: "us", label: "United States" },
]

/** A facet filter that holds its own chosen values, as a table's state would. */
function Facet({
  initial = [],
  ...props
}: Omit<Parameters<typeof TableFacetFilter>[0], "value" | "onValueChange"> & {
  initial?: string[]
}) {
  const [value, setValue] = useState(initial)
  return <TableFacetFilter {...props} value={value} onValueChange={setValue} />
}

function Search() {
  const [value, setValue] = useState("")
  return (
    <SearchInput
      aria-label="Search sites"
      placeholder="Search sites"
      value={value}
      onValueChange={setValue}
    />
  )
}

/** The row above a table, so each story gives it a table's width. */
const meta = preview.meta({
  component: TableToolbar,
  subcomponents: { TableFacetFilter, TableFilterChip },
  args: {
    search: <Search />,
    children: (
      <>
        <Facet label="Plan" options={PLANS} />
        <Facet label="Region" options={REGIONS} multiple={false} />
      </>
    ),
    end: (
      <Button variant="secondary" size="md">
        Columns
      </Button>
    ),
    onClearFilters: fn(),
  },
  parameters: { layout: "padded" },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    const plan = canvas.getByRole("button", { name: "Plan" })
    await userEvent.click(plan)
    const pro = await screen.findByRole("menuitemcheckbox", { name: "Pro" })
    await waitFor(() => expect(pro).toBeVisible())
    await userEvent.click(pro)
    await expect(pro).toBeChecked()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(plan).toHaveTextContent("Pro"))
  },
})

/** A filter with a value is a raised surface with the value, or a count of values, in a pill. */
export const ActiveFilters = meta.story({
  args: {
    activeFilters: 2,
    children: (
      <>
        <Facet label="Plan" options={PLANS} initial={["pro", "team"]} />
        <Facet label="Region" options={REGIONS} multiple={false} initial={["eu"]} />
      </>
    ),
  },
})

/** A filter with a relation: field, relation and value each open a menu. */
export const FilterChips = meta.story({
  args: {
    children: (
      <>
        <Facet label="Plan" options={PLANS} />
        <TableFilterChip
          field="Domain"
          operator="contains"
          value="north"
          operatorMenu={
            <>
              <MenuItem>contains</MenuItem>
              <MenuItem>is</MenuItem>
              <MenuItem>is not</MenuItem>
            </>
          }
          onRemove={fn()}
        />
        <TableFilterChip field="Created" operator="before" value="1 Mar 2026" onRemove={fn()} />
      </>
    ),
  },
})

/** The search alone, with the pickers at the end. */
export const SearchOnly = meta.story({ args: { children: undefined } })

/** On a phone the search fills its own row and the filters fold into one Filters button. */
export const Phone = ActiveFilters.extend({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})

const host = "staging.northwind-international.example.org"

/** A long domain gives up room before the field, relation and remove button do. */
export const LongFilter = meta.story({
  render: () => (
    <div className="w-72 max-w-full">
      <TableFilterChip
        field="Domain"
        fieldMenu={<MenuItem>Domain</MenuItem>}
        operator="does not contain"
        operatorMenu={<MenuItem>does not contain</MenuItem>}
        value={host}
        valueMenu={<MenuItem className="wrap-anywhere">{host}</MenuItem>}
        onRemove={fn()}
      />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const value = canvas.getByText(host)
    const remove = canvas.getByRole("button", { name: "Remove filter" })
    await expect(value.scrollWidth).toBeGreaterThan(value.clientWidth)
    const chip = remove.parentElement
    if (!chip) throw new Error("Missing filter")
    await expect(remove.offsetWidth).toBe(28)
    await expect(remove.getBoundingClientRect().right).toBeLessThanOrEqual(
      chip.getBoundingClientRect().right,
    )
    await userEvent.click(canvas.getByRole("button", { name: host }))
    await expectOpen("menu", "Value")
    await expect(screen.getByRole("menuitem", { name: host })).toBeVisible()
    await userEvent.keyboard("{Escape}")
  },
})

/** The full value of a read-only filter is available on focus and tap. */
export const ReadOnlyValue = meta.story({
  render: () => (
    <div className="w-60 max-w-full">
      <TableFilterChip field="Domain" operator="is" value={host} onRemove={fn()} />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const value = await canvas.findByRole("button", { name: host })
    await userEvent.click(value)
    await waitFor(() => expect(screen.getAllByText(host)[1]).toBeVisible())
    await userEvent.keyboard("{Escape}")
  },
})
