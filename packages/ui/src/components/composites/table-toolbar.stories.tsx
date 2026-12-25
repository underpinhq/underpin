import { useState } from "react"
import { expect, fn, screen, waitFor } from "storybook/test"
import { enterText, expectOpen } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { Button } from "../primitives/button"
import { MenuItem } from "../primitives/menu"
import { SearchInput } from "../primitives/search-input"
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

const OWNERS: TableFacetOption[] = Array.from({ length: 1000 }, (_, index) => ({
  value: `owner-${index + 1}`,
  label: `Owner ${index + 1}`,
}))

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

/** Above 50 options, the menu gets a search field and draws only the first matches. */
export const SearchableFacet = meta.story({
  args: { children: <Facet label="Owner" options={OWNERS} initial={["owner-900"]} /> },
  play: async ({ canvas, userEvent }) => {
    const owner = canvas.getByRole("button", { name: /^Owner/ })
    await userEvent.click(owner)
    await expectOpen("dialog", "Owner")
    await expect(screen.getAllByRole("menuitemcheckbox")).toHaveLength(51)
    await expect(screen.getAllByRole("menuitemcheckbox")[0]).toHaveTextContent("Owner 900")

    const search = screen.getByRole("searchbox", { name: "Search options" })
    await waitFor(() => expect(search).toHaveFocus())
    await enterText(userEvent, search, "owner 777")
    await expect(await screen.findByRole("menuitemcheckbox")).toHaveTextContent("Owner 777")
    await userEvent.keyboard("{Enter}")
    await waitFor(() => expect(owner).toHaveTextContent("2 selected"))
    await expect(search).toHaveValue("")
    await expect(screen.getAllByRole("menuitemcheckbox")[0]).toHaveTextContent("Owner 777")

    await userEvent.tab()
    await expect(screen.getByRole("button", { name: "Clear filter" })).toHaveFocus()
    await userEvent.keyboard("{Enter}")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await expect(owner).toHaveFocus()
    await expect(owner).toHaveTextContent(/^Owner$/)
  },
})

/** With `multiple={false}`, the rows are radios. */
export const SearchableSingleFacet = meta.story({
  args: {
    children: (
      <Facet label="Owner" options={OWNERS} multiple={false} searchPlaceholder="Search owners…" />
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Owner" }))
    await expectOpen("dialog", "Owner")
    await enterText(userEvent, screen.getByRole("searchbox"), "owner 77")
    await waitFor(() => expect(screen.getAllByRole("menuitemradio")).toHaveLength(11))
  },
})

/** The field, relation and value each open a separate menu. */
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

export const SearchOnly = meta.story({ args: { children: undefined } })

/** On phones, filters collapse into one button below the search field. */
export const Phone = ActiveFilters.extend({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})

const host = "staging.northwind-international.example.org"

/** Long values truncate before the field name or controls. */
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

/** Focus or tap the filter to read its full value. */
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
