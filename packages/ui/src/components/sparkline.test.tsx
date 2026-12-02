import { describe, expect, test } from "bun:test"
import { registerDom, render } from "../test-dom"

registerDom()

function getBars() {
  return [...document.querySelectorAll<SVGRectElement>("[data-sparkline] rect")]
}

describe("Sparkline", () => {
  test("draws one bar per positive value, the tallest at three quarters of the box", async () => {
    const { Sparkline } = await import("./sparkline")

    const view = await render(
      <Sparkline data-sparkline data={[4, 2, 6, 3, 5]} bars={[0, 200, -50, 100, 0]} />,
    )

    const bars = getBars()
    expect(bars).toHaveLength(2)
    expect(bars.map(bar => Number(bar.getAttribute("height")))).toEqual([24, 12])
    expect(bars[0]?.getAttribute("fill")).toBe("var(--color-chart-2)")
    await view.unmount()
  })

  test("keeps a bar at either end inside the box", async () => {
    const { Sparkline } = await import("./sparkline")

    const view = await render(<Sparkline data-sparkline data={[1, 2, 3]} bars={[5, 0, 5]} />)

    const [first, last] = getBars()
    expect(Number(first?.getAttribute("x"))).toBe(0)
    expect(Number(last?.getAttribute("x")) + Number(last?.getAttribute("width"))).toBe(100)
    await view.unmount()
  })

  test("draws no bars without a positive value", async () => {
    const { Sparkline } = await import("./sparkline")

    const view = await render(<Sparkline data-sparkline data={[1, 2]} bars={[0, 0]} />)

    expect(getBars()).toHaveLength(0)
    await view.unmount()
  })
})
