import { describe, expect, mock, test } from "bun:test"
import { useState } from "react"
import {
  click,
  DESKTOP_WIDTH,
  listAxeViolations,
  PHONE_WIDTH,
  press,
  registerDom,
  render,
  resize,
} from "../test-dom"

registerDom()

const OPTIONS = [
  { value: "free", label: "Free" },
  { value: "premium", label: "Premium" },
]

function getTrigger() {
  const trigger = document.querySelector<HTMLElement>("[aria-haspopup]")
  if (!trigger) throw new Error("No facet trigger")
  return trigger
}

describe("TableToolbar", () => {
  test("puts the search first and the pickers at the end", async () => {
    const { TableToolbar } = await import("./table-toolbar")

    const view = await render(
      <TableToolbar
        search={<input aria-label="Search" />}
        end={<button type="button">Columns</button>}
      >
        <button type="button">Filter</button>
      </TableToolbar>,
    )

    const [search, filter, end] = [
      ...(document.body.firstElementChild?.firstElementChild?.children ?? []),
    ]
    expect(search?.className).toContain("w-50")
    expect(search?.className).toContain("max-sm:w-full")
    expect(filter?.textContent).toBe("Filter")
    expect(end?.className).toContain("ml-auto")

    await view.unmount()
  })
})

describe("TableFacetFilter", () => {
  test("turns from a dashed button into one that shows its value", async () => {
    const { TableFacetFilter } = await import("./table-toolbar")

    function Facet() {
      const [value, setValue] = useState<string[]>([])
      return (
        <TableFacetFilter label="Tier" options={OPTIONS} value={value} onValueChange={setValue} />
      )
    }

    const view = await render(<Facet />)
    expect(getTrigger().hasAttribute("data-active")).toBe(false)
    expect(getTrigger().className).toContain("border-dashed")

    await click(getTrigger())
    const items = [...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')]
    expect(items.map(item => item.textContent)).toEqual(["Free", "Premium"])
    const premium = items[1]
    if (!premium) throw new Error("No Premium option")
    await click(premium)

    expect(getTrigger().hasAttribute("data-active")).toBe(true)
    expect(getTrigger().textContent).toBe("TierPremium")
    await press(premium, "Escape")
    expect(document.querySelector('[role="menu"]')).toBeNull()
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("counts several values and clears them from its menu", async () => {
    const { TableFacetFilter } = await import("./table-toolbar")
    const onValueChange = mock((_value: string[]) => {})

    const view = await render(
      <TableFacetFilter
        label="Tier"
        options={OPTIONS}
        value={["free", "premium"]}
        onValueChange={onValueChange}
      />,
    )
    expect(getTrigger().textContent).toBe("Tier2 selected")

    await click(getTrigger())
    const clear = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      item => item.textContent === "Clear filter",
    )
    if (!clear) throw new Error("No Clear filter item")
    await click(clear)
    expect(onValueChange).toHaveBeenCalledWith([])

    await view.unmount()
  })

  test("picks one value at a time when it is not multiple", async () => {
    const { TableFacetFilter } = await import("./table-toolbar")
    const onValueChange = mock((_value: string[]) => {})

    const view = await render(
      <TableFacetFilter
        label="Tier"
        options={OPTIONS}
        value={["free"]}
        multiple={false}
        onValueChange={onValueChange}
      />,
    )

    await click(getTrigger())
    const items = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')]
    expect(items.map(item => item.getAttribute("aria-checked"))).toEqual(["true", "false"])
    const premium = items[1]
    if (!premium) throw new Error("No Premium option")
    await click(premium)
    expect(onValueChange).toHaveBeenCalledWith(["premium"])
    expect(document.querySelector('[role="menu"]')).toBeNull()
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("writes nothing when the chosen value is picked again", async () => {
    const { TableFacetFilter } = await import("./table-toolbar")
    const onValueChange = mock((_value: string[]) => {})

    const view = await render(
      <TableFacetFilter
        label="Tier"
        options={OPTIONS}
        value={["free"]}
        multiple={false}
        onValueChange={onValueChange}
      />,
    )

    await click(getTrigger())
    const free = document.querySelector<HTMLElement>('[role="menuitemradio"]')
    if (!free) throw new Error("No Free option")
    await click(free)
    expect(onValueChange).not.toHaveBeenCalled()

    await view.unmount()
  })
})

describe("TableFilterChip", () => {
  test("reads field, relation and value, and removes itself", async () => {
    const { TableFilterChip } = await import("./table-toolbar")
    const { MenuItem } = await import("./menu")
    const onRemove = mock(() => {})

    const view = await render(
      <TableFilterChip
        field="Status"
        operator="is"
        value="Published"
        valueMenu={<MenuItem>Draft</MenuItem>}
        onRemove={onRemove}
      />,
    )

    expect(document.body.textContent).toBe("StatusisPublished")
    // Only the value has a menu, so only it is a trigger.
    expect(document.querySelectorAll("[aria-haspopup]").length).toBe(1)
    const remove = document.querySelector<HTMLElement>('button[aria-label="Remove filter"]')
    if (!remove) throw new Error("No remove button")
    await click(remove)
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })
})

/** The Filters button on a phone: the first button the toolbar draws. */
function getFiltersButton() {
  const button = document.querySelector<HTMLButtonElement>("button")
  if (!button) throw new Error("No Filters button")
  return button
}

/** An element's text as a screen reader reads it, without the parts hidden from it. */
function readSpokenText(element: Element) {
  const copy = element.cloneNode(true) as Element
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
  return copy.textContent
}

/** Lets a closing sheet finish and hand focus back. */
async function settle() {
  const { act } = await import("react")
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 50))
  })
}

describe("TableToolbar on a phone", () => {
  test("folds the filters into one button with their count, opening them in a sheet", async () => {
    const { TableToolbar } = await import("./table-toolbar")
    const onClearFilters = mock(() => {})
    await resize(PHONE_WIDTH)

    try {
      const view = await render(
        <TableToolbar activeFilters={2} onClearFilters={onClearFilters}>
          <button type="button">Status</button>
          <button type="button">Category</button>
        </TableToolbar>,
      )

      const trigger = getFiltersButton()
      expect(readSpokenText(trigger)).toBe("Filters, 2 active")
      expect(document.querySelectorAll("button")).toHaveLength(1)
      await click(trigger)

      const sheet = document.querySelector('[role="dialog"]')
      expect(sheet?.textContent).toContain("Status")
      expect(sheet?.textContent).toContain("Category")
      const clear = [...(sheet?.querySelectorAll("button") ?? [])].find(
        button => button.textContent === "Clear filters",
      )
      if (!clear) throw new Error("No Clear button")
      await click(clear)
      expect(onClearFilters).toHaveBeenCalledTimes(1)
      // Clear closes the sheet, and focus goes back to the button that opened it.
      await settle()
      expect(document.querySelector('[role="dialog"]')).toBeNull()
      expect(document.activeElement).toBe(getFiltersButton())

      await view.unmount()
    } finally {
      await resize(DESKTOP_WIDTH)
    }
  })

  test("keeps the filters in the row from `sm` up", async () => {
    const { TableToolbar } = await import("./table-toolbar")
    await resize(DESKTOP_WIDTH)

    const view = await render(
      <TableToolbar activeFilters={1}>
        <button type="button">Status</button>
      </TableToolbar>,
    )

    expect([...document.querySelectorAll("button")].map(button => button.textContent)).toEqual([
      "Status",
    ])

    await view.unmount()
  })

  test("offers Clear when no count is given", async () => {
    const { TableToolbar } = await import("./table-toolbar")
    await resize(PHONE_WIDTH)

    try {
      const view = await render(
        <TableToolbar onClearFilters={() => {}}>
          <button type="button">Status</button>
        </TableToolbar>,
      )

      expect(readSpokenText(getFiltersButton())).toBe("Filters")
      await click(getFiltersButton())
      const labels = [...document.querySelectorAll('[role="dialog"] button')].map(
        button => button.textContent,
      )
      expect(labels).toContain("Clear filters")

      await view.unmount()
    } finally {
      await resize(DESKTOP_WIDTH)
    }
  })

  test("draws no Filters button when every filter is left out", async () => {
    const { TableToolbar } = await import("./table-toolbar")
    await resize(PHONE_WIDTH)

    try {
      const view = await render(
        <TableToolbar>
          {false}
          {false}
        </TableToolbar>,
      )

      expect(document.querySelector("button")).toBeNull()

      await view.unmount()
    } finally {
      await resize(DESKTOP_WIDTH)
    }
  })
})
