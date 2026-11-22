import { describe, expect, test } from "bun:test"
import type { ReactElement } from "react"
import { registerDom, render as renderTree } from "../test-dom"

registerDom()

const CHART = {
  data: [
    { date: new Date("2026-09-01T00:00:00Z"), value: 4 },
    { date: new Date("2026-09-02T00:00:00Z"), value: 9 },
  ],
  label: "Visitors",
  formatTick: String,
  formatValue: String,
  formatDate: (date: Date) => date.toISOString(),
  formatTooltipDate: (date: Date) => date.toISOString(),
  className: "chart-marker",
}

/** Mounts the card with the chart's code already loaded, so the chart draws on first render. */
async function render(element: ReactElement) {
  const { loadTimeSeriesChart } = await import("./time-series-chart")
  await loadTimeSeriesChart()
  const view = await renderTree(element)
  const { act } = await import("react")
  await act(async () => new Promise(resolve => setTimeout(resolve, 0)))
  return view
}

describe("PerformanceCard", () => {
  test("draws the header, the strip and the chart in one card", async () => {
    const { PerformanceCard } = await import("./performance-card")

    const view = await render(
      <PerformanceCard
        header={<h2>Performance</h2>}
        strip={<div>Strip marker</div>}
        chart={CHART}
        footnote="Excludes bots"
      />,
    )

    const card = document.querySelector("h2")?.parentElement
    expect(card?.textContent).toContain("Strip marker")
    expect(card?.textContent).toContain("Excludes bots")
    expect(card?.querySelector(".chart-marker")).not.toBeNull()
    expect(card?.querySelector(".chart-marker")?.className).toContain("transition-none")

    await view.unmount()
  })

  test("draws the skeleton while loading or with no chart yet", async () => {
    const { PerformanceCard } = await import("./performance-card")

    for (const props of [{ isLoading: true, chart: CHART }, {}]) {
      const view = await render(<PerformanceCard strip={null} {...props} />)
      expect(document.querySelector(".animate-pulse")).not.toBeNull()
      expect(document.querySelector(".chart-marker")).toBeNull()
      await view.unmount()
    }
  })

  test("dims the chart while it shows an earlier range", async () => {
    const { PerformanceCard } = await import("./performance-card")

    const view = await render(<PerformanceCard strip={null} chart={CHART} isPlaceholder />)
    expect(document.querySelector(".chart-marker")?.className).toContain("opacity-50")

    await view.unmount()
  })

  test("shows the error only while there is nothing to draw", async () => {
    const { PerformanceCard } = await import("./performance-card")
    const error = <p>Error marker</p>

    // A first load that failed: no chart, and the error wins over the skeleton.
    const failed = await render(<PerformanceCard strip={null} isLoading error={error} />)
    expect(document.body.textContent).toContain("Error marker")
    expect(document.querySelector(".animate-pulse")).toBeNull()
    await failed.unmount()

    // A refetch that failed keeps the series already on screen.
    const kept = await render(<PerformanceCard strip={null} chart={CHART} error={error} />)
    expect(document.body.textContent).not.toContain("Error marker")
    expect(document.querySelector(".chart-marker")).not.toBeNull()
    await kept.unmount()
  })

  test("says so when the range has no data, in its own words or the caller's", async () => {
    const { PerformanceCard } = await import("./performance-card")
    const chart = { ...CHART, data: [] }

    const plain = await render(<PerformanceCard strip={null} chart={chart} />)
    expect(document.body.textContent).toContain("No data in this range")
    await plain.unmount()

    const own = await render(
      <PerformanceCard strip={null} chart={chart} empty={<p>Nothing yet</p>} />,
    )
    expect(document.body.textContent).toContain("Nothing yet")
    await own.unmount()
  })
})
