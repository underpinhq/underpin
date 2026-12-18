import { describe, expect, test } from "bun:test"
import { click, listAxeViolations, registerDom, render } from "../../test-dom"

registerDom()

describe("Tabs", () => {
  test("draws the underline variant as view tabs with counts", async () => {
    const { Tabs, TabsCount, TabsList, TabsPanel, TabsTrigger } = await import("./tabs")

    const view = await render(
      <Tabs defaultValue="all">
        <TabsList variant="underline" aria-label="Views">
          <TabsTrigger value="all">
            All <TabsCount>1,204</TabsCount>
          </TabsTrigger>
          <TabsTrigger value="review">
            Needs review <TabsCount tone="warning">3</TabsCount>
          </TabsTrigger>
        </TabsList>
        <TabsPanel value="all">Every tool</TabsPanel>
        <TabsPanel value="review">Tools to review</TabsPanel>
      </Tabs>,
    )

    const list = document.querySelector('[role="tablist"]')
    // The hairline is an inset shadow, so the underline covers it rather than stacking above it.
    expect(list?.className).toContain("shadow-[inset_0_-1px_0_var(--tabs-edge,var(--color-edge))]")
    expect(list?.className).not.toContain("border-b")
    // A row wider than a phone scrolls rather than wrapping or squeezing its labels.
    expect(list?.className).toContain("overflow-x-auto")
    const tabs = [...document.querySelectorAll<HTMLElement>('[role="tab"]')]
    expect(tabs[0]?.className).toContain("h-9")
    expect(tabs[0]?.className).toContain("shrink-0")
    expect(tabs[0]?.className).toContain("data-active:text-ink")
    expect(tabs[1]?.querySelector("span")?.className).toContain("bg-warning-subtle")
    // The indicator is the 2px ink underline, not the segmented pill.
    const indicator = list?.querySelector(":scope > span")
    expect(indicator?.className).toContain("h-0.5")
    expect(indicator?.className).toContain("bg-ink")

    const second = tabs[1]
    if (!second) throw new Error("No second tab")
    await click(second)
    expect(second.getAttribute("aria-selected")).toBe("true")
    expect(document.body.textContent).toContain("Tools to review")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("keeps a route change in view at either end without undoing a swipe", async () => {
    const { Tabs, TabsCount, TabsList, TabsTrigger } = await import("./tabs")
    function renderViews(value: string, count?: number) {
      return (
        <Tabs value={value}>
          <TabsList variant="underline" aria-label="Views">
            <TabsTrigger value="all">All {count && <TabsCount>{count}</TabsCount>}</TabsTrigger>
            <TabsTrigger value="trial">Trial</TabsTrigger>
            <TabsTrigger value="paid">Paid</TabsTrigger>
            <TabsTrigger value="lapsed">Lapsed</TabsTrigger>
          </TabsList>
        </Tabs>
      )
    }
    const view = await render(renderViews("all"))
    const list = document.querySelector<HTMLElement>('[role="tablist"]')
    if (!list) throw new Error("Missing tabs")
    expect(list.className).toContain("py-px")

    // happy-dom lays nothing out. Four 80px tabs fit into a 100px window one at a time.
    let countWidth = 0
    Object.defineProperties(list, {
      clientWidth: { value: 100 },
      scrollWidth: { get: () => 320 + countWidth },
    })
    for (const [index, tab] of list.querySelectorAll('[role="tab"]').entries()) {
      Object.defineProperties(tab, {
        offsetLeft: { get: () => (index === 0 ? 0 : index * 80 + countWidth) },
        offsetWidth: { value: 80 },
      })
    }

    await view.rerender(renderViews("lapsed"))
    expect(list.scrollLeft).toBe(220)

    // A count arrives on the first tab, shifting the last one without changing the route.
    countWidth = 40
    await view.rerender(renderViews("lapsed", 1234))
    expect(list.scrollLeft).toBe(260)

    list.scrollLeft = 120
    list.dispatchEvent(new Event("scroll"))
    expect(list.scrollLeft).toBe(120)
    await view.rerender(renderViews("all", 1234))
    expect(list.scrollLeft).toBe(0)
    await view.unmount()
  })

  test("keeps the segmented pill by default", async () => {
    const { Tabs, TabsList, TabsTrigger } = await import("./tabs")

    const view = await render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Kind">
          <TabsTrigger value="a">A</TabsTrigger>
        </TabsList>
      </Tabs>,
    )
    expect(document.querySelector('[role="tablist"]')?.className).toContain("bg-well")

    await view.unmount()
  })
})
