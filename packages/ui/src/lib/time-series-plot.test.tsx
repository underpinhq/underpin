import { afterEach, describe, expect, mock, test } from "bun:test"
import { HOUR_MS } from "@underpin/utils"
import { press, registerDom, render } from "../test-dom"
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

function plotSurface() {
  const svg = document.querySelector("svg.ts-chart")
  if (!svg) throw new Error("Missing chart")
  // happy-dom has no layout. Map pointer coordinates directly to the plot's viewBox.
  const [, , width, height] = svg.getAttribute("viewBox")?.split(" ").map(Number) ?? []
  svg.getBoundingClientRect = () => new DOMRect(0, 0, width, height)
  return svg
}

function layer(key: string) {
  const group = document.querySelector(`[data-ts-key="${key}"]`)
  if (!group) throw new Error(`Missing layer ${key}`)
  return group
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
    const width = plotSurface().getBoundingClientRect().width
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

  test("rapid moves update the date and comparison markers together without redrawing bars", async () => {
    const { act } = await import("react")
    const nextHour = new Date(MIDNIGHT.getTime() + HOUR_MS)
    const onPointClick = mock()
    await drawPlot({
      data: [
        { date: MIDNIGHT, value: 5, previous: 0, bar: 8 },
        { date: nextHour, value: 10, bar: 4, partial: true },
      ],
      notes: [{ date: nextHour, text: "Launch" }],
      formatBarValue: value => `$${value}`,
      onPointClick,
    })
    const svg = plotSurface()
    const width = svg.getBoundingClientRect().width
    const bars = layer("bar")
    const onMutation = mock()
    const observer = new MutationObserver(onMutation)
    observer.observe(bars, { attributes: true, childList: true, subtree: true })

    await act(async () => {
      for (const clientX of [0, width, 0, width]) {
        svg.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX, clientY: 210 }))
        await Promise.resolve()
        const guide = layer("focus")
        expect(guide.firstElementChild?.getAttribute("x1")).toBe(String(clientX))
        expect(guide.querySelectorAll("circle")).toHaveLength(clientX === 0 ? 2 : 1)
        expect(document.querySelector(".ts-chart-tooltip")?.textContent).toContain(
          (clientX === 0 ? MIDNIGHT : nextHour).toISOString(),
        )
      }
    })
    expect(layer("bar")).toBe(bars)
    expect(onMutation).not.toHaveBeenCalled()
    expect(observer.takeRecords()).toHaveLength(0)
    observer.disconnect()
    const tooltip = document.querySelector(".ts-chart-tooltip")?.textContent
    expect(tooltip).toContain("$4")
    expect(tooltip).toContain("Launch")
    await press(svg, "Home")
    await press(svg, "Enter")
    expect(onPointClick).toHaveBeenCalledWith(MIDNIGHT, nextHour)
  })

  test("a touch selects the day and dismisses its tooltip after the click", async () => {
    const { act } = await import("react")
    const onPointClick = mock()
    await drawPlot({ data: [{ date: MIDNIGHT, value: 3 }], onPointClick })
    const svg = plotSurface()
    const touch = { bubbles: true, pointerType: "touch", clientX: 10, clientY: 100 }
    await act(async () => {
      svg.dispatchEvent(new PointerEvent("pointermove", touch))
    })
    expect(document.querySelector(".ts-chart-tooltip")?.textContent).toContain(
      MIDNIGHT.toISOString(),
    )
    await act(async () => {
      svg.dispatchEvent(new PointerEvent("pointerup", touch))
      svg.dispatchEvent(new MouseEvent("click", touch))
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(onPointClick).toHaveBeenCalledWith(MIDNIGHT, new Date(MIDNIGHT.getTime() + HOUR_MS))
    expect(document.querySelector(".ts-chart-tooltip:not([hidden])")).toBeNull()
  })

  test("focus on a bar marks every line, including zero at the plot edge", async () => {
    await drawPlot({
      data: [{ date: MIDNIGHT, value: 0, values: { a: 10 }, bar: 9 }],
      domain: [0, 10],
      notes: [{ date: MIDNIGHT, text: "Launch" }],
      series: [
        { key: "a", label: "A" },
        { key: "b", label: "B" },
      ],
    })
    const svg = plotSurface()
    await press(svg, "Home")
    const guide = layer("focus")
    const rule = layer("focus:rule")
    const markers = [...guide.querySelectorAll("circle")]
    expect(markers.map(marker => marker.getAttribute("cy"))).toEqual([
      rule.getAttribute("y1"),
      rule.getAttribute("y2"),
    ])
    expect(markers.map(marker => marker.getAttribute("fill"))).toEqual([
      "var(--color-chart-1)",
      "var(--color-chart-2)",
    ])
    expect(guide.closest("[clip-path]")).toBeNull()
    const note = layer(`note-${MIDNIGHT.getTime()}`)
    expect(markers[1]?.compareDocumentPosition(note)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  test("a neighboring date's rule stays behind the note on a dense plot", async () => {
    await drawPlot({
      data: Array.from({ length: 365 }, (_, index) => ({
        date: new Date(MIDNIGHT.getTime() + index * HOUR_MS),
        value: 10,
      })),
      notes: [{ date: MIDNIGHT, text: "Launch" }],
    })
    const svg = plotSurface()
    await press(svg, "Home")
    await press(svg, "ArrowRight")
    const rule = layer("focus:rule")
    const note = layer(`note-${MIDNIGHT.getTime()}`)
    const offset = Number(rule.getAttribute("x1"))
    expect(offset).toBeGreaterThan(0)
    expect(offset).toBeLessThan(6.4)
    expect(rule.compareDocumentPosition(note)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  test("only partial bars and refunds draw extra layers at the paired bar width and offset", async () => {
    await drawPlot({
      shape: "bar",
      notes: [{ date: MIDNIGHT, text: "Pricing change" }],
      data: Array.from({ length: 40 }, (_, index) => ({
        date: new Date(MIDNIGHT.getTime() + index * HOUR_MS),
        value: 0,
        previous: 7,
        bar: index === 0 ? 0 : index === 1 ? -5 : 10,
        partial: index === 0 || index === 39,
        outline: index === 39 ? 4 : 0,
      })),
    })
    const fill = layer("bar-running")
    const edge = layer("bar-running-edge")
    const refunds = layer("outline-running")
    expect(fill.children).toHaveLength(2)
    expect(edge.children).toHaveLength(2)
    expect(edge.firstElementChild?.getAttribute("stroke")).toBe("transparent")
    expect(refunds.children).toHaveLength(1)
    for (const [partial, backing] of [
      [fill, layer("bar-mask")],
      [refunds, layer("outline-mask")],
    ] as const) {
      const path = partial.lastElementChild?.getAttribute("d")
      expect(path).toBeTruthy()
      expect(path).toBe(backing.lastElementChild?.getAttribute("d"))
    }
    const svg = plotSurface()
    await press(svg, "Home")
    const guide = layer("focus")
    expect(guide.querySelectorAll("circle")).toHaveLength(0)
    expect(guide.querySelectorAll("line")).toHaveLength(1)
  })
})
