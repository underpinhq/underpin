import { useState } from "react"
import { expect, fn, screen, waitFor } from "storybook/test"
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
