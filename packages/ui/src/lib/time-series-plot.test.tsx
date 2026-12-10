import { afterEach, describe, expect, test } from "bun:test"
import { HOUR_MS } from "@underpin/utils"
import { registerDom, render } from "../test-dom"
import type { TimeSeriesChartProps } from "./time-series-plot"

registerDom()

const MIDNIGHT = new Date("2026-12-06T00:00:00Z")

/** The chart's props, with every reading formatted plainly: a tick reads as its UTC hour. */
const PROPS = {
  label: "Visitors",
  formatTick: String,
  formatValue: String,
  formatDate: (date: Date) => `h${date.getUTCHours()}`,
  formatTooltipDate: (date: Date) => date.toISOString(),
  bucketEnd: (date: Date) => new Date(date.getTime() + HOUR_MS),
}

let unmount: (() => Promise<void>) | undefined

afterEach(async () => {
  await unmount?.()
  unmount = undefined
})

/** Draws the plot and waits for its deferred first render. */
async function drawPlot(props: Partial<TimeSeriesChartProps> & Pick<TimeSeriesChartProps, "data">) {
  const { act } = await import("react")
  const { TimeSeriesPlot } = await import("./time-series-plot")
  const view = await render(<TimeSeriesPlot {...PROPS} {...props} />)
  unmount = view.unmount
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0))
  })
}

function getDots() {
  return [...document.querySelectorAll(".ts-chart__dot circle")]
}

function getDateTicks() {
  return [...document.querySelectorAll("[data-ts-key^='x-tick-label']")].map(
    tick => tick.textContent,
  )
}

describe("TimeSeriesPlot", () => {
  test("today at 00:30 lays out the whole day and marks the one hour it has", async () => {
    await drawPlot({
      data: [{ date: MIDNIGHT, value: 334, partial: true }],
      axisEnd: new Date(MIDNIGHT.getTime() + 24 * HOUR_MS),
    })

    const ticks = getDateTicks()
    expect(ticks[0]).toBe("h0")
    expect(ticks.at(-1)).toBe("h23")
    expect(getDots()).toHaveLength(1)
    expect(getDots()[0]?.getAttribute("fill")).toBe("var(--color-chart-1)")
  })

  test("the line stops at the last bucket, with the rest of the day left empty", async () => {
    await drawPlot({
      data: [
        { date: MIDNIGHT, value: 334 },
        { date: new Date(MIDNIGHT.getTime() + HOUR_MS), value: 120, partial: true },
      ],
      axisEnd: new Date(MIDNIGHT.getTime() + 24 * HOUR_MS),
    })

    expect(getDateTicks().at(-1)).toBe("h23")
    // Two points draw a line, so no dot stands in for one.
    expect(getDots()).toHaveLength(0)
    // The dashed line reaches the running hour and ends there, near the start of the axis.
    const line = document.querySelector("[data-ts-key='value-running:object:null:segment:0']")
    const xs = [...(line?.getAttribute("d") ?? "").matchAll(/(-?[\d.]+),-?[\d.]+/g)].map(match =>
      Number(match[1]),
    )
    const width = Number(
      document.querySelector("svg.ts-chart")?.getAttribute("viewBox")?.split(" ")[2],
    )
    expect(xs.length).toBeGreaterThan(0)
    expect(Math.max(...xs)).toBeLessThan(width / 4)
  })

  test("without an end the axis stops at the last bucket", async () => {
    await drawPlot({
      data: [
        { date: MIDNIGHT, value: 334 },
        { date: new Date(MIDNIGHT.getTime() + HOUR_MS), value: 120 },
      ],
    })

    expect(getDateTicks()).toEqual(["h0", "h1"])
  })

  test("a range of one bucket draws a dot, whatever the range", async () => {
    await drawPlot({ data: [{ date: MIDNIGHT, value: 12 }], bucketEnd: undefined })

    expect(getDots()).toHaveLength(1)
  })

  test("a lone bucket draws a dot for its compared period too", async () => {
    await drawPlot({ data: [{ date: MIDNIGHT, value: 12, previous: 9 }] })

    expect(getDots()).toHaveLength(2)
  })

  test("a lone bucket draws a dot on every line of a multi-series plot", async () => {
    await drawPlot({
      data: [{ date: MIDNIGHT, value: 0, values: { a: 3, b: 5 } }],
      series: [
        { key: "a", label: "A" },
        { key: "b", label: "B" },
      ],
    })

    expect(getDots()).toHaveLength(2)
  })

  test("a lone bucket drawn as bars has its bar, and no dot", async () => {
    await drawPlot({ data: [{ date: MIDNIGHT, value: 12, bar: 12 }], shape: "bar" })

    expect(getDots()).toHaveLength(0)
  })
})
