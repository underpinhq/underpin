import { describe, expect, test } from "bun:test"
import { click, press, registerDom, render } from "../test-dom"

registerDom()

function getElement(selector: string) {
  const element = document.querySelector<HTMLElement>(selector)
  if (!element) throw new Error(`Missing ${selector}`)
  return element
}

describe("Base UI className callbacks", () => {
  test("restores the checkbox defaults when the callback returns undefined", async () => {
    const { Checkbox } = await import("../components/primitives/checkbox")
    const view = await render(
      <Checkbox
        aria-label="Weekly email"
        className={({ checked }) => (checked ? "size-6" : undefined)}
      />,
    )

    const checkbox = getElement('[role="checkbox"]')
    const initial = checkbox.className
    expect(checkbox.classList.contains("size-4")).toBe(true)
    await click(checkbox)
    expect(checkbox.classList.contains("size-6")).toBe(true)
    expect(checkbox.classList.contains("size-4")).toBe(false)
    await click(checkbox)
    expect(checkbox.className).toBe(initial)
    await view.unmount()
  })

  test("styles the radio card label and keeps it clickable with a custom radio", async () => {
    const { Radio, RadioCard, RadioGroup } = await import("../components/primitives/radio-group")
    const view = await render(
      <RadioGroup defaultValue="monthly" aria-label="Plan">
        <Radio
          value="monthly"
          aria-label="Monthly"
          className={({ checked }) => (checked ? "size-5" : undefined)}
        />
        <RadioCard
          id="annual"
          value="annual"
          label="Annual"
          render={<span data-custom="" />}
          className={({ checked }) => (checked ? "gap-4" : "gap-3")}
        />
      </RadioGroup>,
    )

    const card = getElement("label")
    const radio = getElement("[data-custom]")
    expect(card.classList.contains("gap-3")).toBe(true)
    expect(card.classList.contains("gap-2.5")).toBe(false)
    expect(radio.classList.contains("gap-3")).toBe(false)
    expect(getElement('[role="radio"]').classList.contains("size-5")).toBe(true)
    await click(card)
    expect(radio.getAttribute("aria-checked")).toBe("true")
    expect(card.classList.contains("gap-4")).toBe(true)
    expect(card.classList.contains("gap-3")).toBe(false)
    expect(getElement('[role="radio"]').classList.contains("size-4")).toBe(true)
    await view.unmount()
  })

  test("passes the same state to a card's custom renderer and label", async () => {
    const { RadioCard, RadioGroup } = await import("../components/primitives/radio-group")
    const view = await render(
      <RadioGroup aria-label="Plan">
        <RadioCard
          value="annual"
          label="Annual"
          render={(props, { checked }) => <span {...props} data-active={checked} />}
          className={({ checked }) => (checked ? "gap-4" : undefined)}
        />
        <RadioCard value="monthly" label="Monthly" className="gap-1" />
      </RadioGroup>,
    )

    const card = getElement("label")
    const radio = getElement('[role="radio"]')
    expect(card.classList.contains("gap-2.5")).toBe(true)
    expect(radio.dataset.active).toBe("false")
    await click(card)
    expect(card.classList.contains("gap-4")).toBe(true)
    expect(radio.dataset.active).toBe("true")
    await click(getElement("label.gap-1"))
    expect(card.classList.contains("gap-2.5")).toBe(true)
    expect(radio.dataset.active).toBe("false")
    await view.unmount()
  })

  test("merges trigger and item classes as a select opens and the highlight moves", async () => {
    const { Select, SelectContent, SelectItem, SelectTrigger } =
      await import("../components/primitives/select")
    const { act } = await import("react")
    const view = await render(
      <Select defaultValue="blog">
        <SelectTrigger className={({ open }) => (open ? "px-5" : undefined)}>Site</SelectTrigger>
        <SelectContent id="sites" className={({ open }) => (open ? "shadow-none" : undefined)}>
          <SelectItem value="blog">Blog</SelectItem>
          <SelectItem
            value="docs"
            className={({ highlighted }) => (highlighted ? "px-4" : undefined)}
          >
            Docs
          </SelectItem>
        </SelectContent>
      </Select>,
    )

    const trigger = getElement('[role="combobox"]')
    expect(trigger.classList.contains("px-3")).toBe(true)
    await click(trigger)
    expect(trigger.classList.contains("px-5")).toBe(true)
    expect(trigger.classList.contains("px-3")).toBe(false)
    const popup = getElement("#sites")
    expect(popup.classList.contains("shadow-none")).toBe(true)
    expect(popup.classList.contains("shadow-overlay")).toBe(false)

    const first = getElement('[role="option"]')
    const second = getElement('[role="option"]:last-child')
    await act(async () => first.focus())
    await press(first, "ArrowDown")
    expect(second.classList.contains("px-4")).toBe(true)
    expect(second.classList.contains("px-2")).toBe(false)
    await press(second, "ArrowUp")
    expect(second.classList.contains("px-2")).toBe(true)
    await view.unmount()
  })

  test("updates the active tab and preserves a string override on the other tab", async () => {
    const { Tabs, TabsList, TabsTrigger } = await import("../components/primitives/tabs")
    const view = await render(
      <Tabs defaultValue="all">
        <TabsList variant="underline" aria-label="Views">
          <TabsTrigger value="all" className={({ active }) => (active ? "h-12" : undefined)}>
            All
          </TabsTrigger>
          <TabsTrigger value="new" className="h-10">
            New
          </TabsTrigger>
        </TabsList>
      </Tabs>,
    )
    const first = getElement('[role="tab"]')
    const second = getElement('[role="tab"]:last-child')
    expect(first.classList.contains("h-12")).toBe(true)
    expect(first.classList.contains("h-9")).toBe(false)
    await click(second)
    expect(first.classList.contains("h-9")).toBe(true)
    expect(second.classList.contains("h-10")).toBe(true)
    expect(second.classList.contains("h-9")).toBe(false)
    await view.unmount()
  })
})
