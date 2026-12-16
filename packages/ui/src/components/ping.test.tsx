import { describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render } from "../test-dom"

registerDom()

describe("Ping", () => {
  test("is still and hidden from screen readers by default", async () => {
    const { Ping } = await import("./ping")

    const view = await render(<Ping tone="success" />)

    const dot = document.querySelector("span")
    expect(dot?.getAttribute("aria-hidden")).toBe("true")
    expect(document.querySelector(".animate-ping")).toBeNull()

    await view.unmount()
  })

  test("is an image named by its label, and glows when asked", async () => {
    const { Ping } = await import("./ping")

    const view = await render(<Ping tone="success" label="Visitors online" animate />)

    const dot = document.querySelector('[role="img"]')
    expect(dot?.getAttribute("aria-label")).toBe("Visitors online")
    expect(document.querySelector(".animate-ping")).not.toBeNull()
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test.each([
    ["sm", "size-1.5", "size-3"],
    ["md", "size-2", "size-4"],
    ["lg", "size-2.5", "size-5"],
  ] as const)("%s reserves space for the ring only when animated", async (size, dot, ring) => {
    const { Ping } = await import("./ping")
    const view = await render(
      <>
        <Ping size={size} label="Idle" />
        <Ping size={size} label="Live" animate />
      </>,
    )

    const [idle, live] = document.querySelectorAll('[role="img"]')
    expect(idle?.classList.contains(dot)).toBe(true)
    expect(live?.classList.contains(ring)).toBe(true)
    await view.unmount()
  })

  test("takes the brand's colour in the brand tone", async () => {
    const { Ping } = await import("./ping")

    const view = await render(<Ping tone="brand" />)

    expect(document.querySelector("span")?.className).toContain("text-brand")

    await view.unmount()
  })
})
