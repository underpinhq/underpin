import { describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render } from "../test-dom"

registerDom()

function getInput() {
  const input = document.querySelector("input")
  if (!input) throw new Error("No input")
  return input
}

describe("Input", () => {
  test("renders a bare input without a prefix", async () => {
    const { Input } = await import("./input")

    const view = await render(<Input aria-label="Name" />)

    expect(getInput().nextElementSibling).toBeNull()
    expect(getInput().style.getPropertyValue("--input-prefix")).toBe("")
    expect(getInput().className).not.toContain("--input-prefix")

    await view.unmount()
  })

  test("draws a prefix inside the box that a click passes through to the input", async () => {
    const { Input } = await import("./input")

    const view = await render(
      <Input id="slug" aria-label="Slug" prefix="dirstarter.com/blog/" defaultValue="launch" />,
    )

    const input = getInput()
    const prefix = input.nextElementSibling
    expect(prefix?.textContent).toBe("dirstarter.com/blog/")
    expect(prefix?.className).toContain("pointer-events-none")
    expect(prefix?.className).toContain("text-ink-muted")
    // The input runs under the prefix, its value starting 2px past the prefix's width.
    expect(input.id).toBe("slug")
    expect(input.className).toContain("ps-[calc(var(--input-prefix)+2px)]")
    expect(input.style.getPropertyValue("--input-prefix")).not.toBe("")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("starts the prefix at each size's own padding", async () => {
    const { Input } = await import("./input")

    const view = await render(<Input aria-label="Slug" size="sm" prefix="/blog/" />)
    expect(getInput().nextElementSibling?.className).toContain("ps-2")

    await view.rerender(<Input aria-label="Slug" size="lg" prefix="/blog/" />)
    expect(getInput().nextElementSibling?.className).toContain("ps-3.5")
    expect(getInput().nextElementSibling?.className).toContain("text-sm")

    await view.unmount()
  })

  test("draws an icon prefix as the search field draws its icon", async () => {
    const { Input } = await import("./input")

    const view = await render(<Input aria-label="Website" prefix={<svg data-icon />} />)

    const icon = getInput().nextElementSibling
    expect(icon?.getAttribute("aria-hidden")).toBe("true")
    expect(icon?.className).toContain("pointer-events-none")
    expect(icon?.querySelector("[data-icon]")).not.toBeNull()
    expect(getInput().className).toContain("ps-8.5")
    expect(getInput().style.getPropertyValue("--input-prefix")).toBe("")

    await view.unmount()
  })

  test("places an icon prefix at each size's own inset", async () => {
    const { Input } = await import("./input")

    const view = await render(<Input aria-label="Website" size="sm" prefix={<svg />} />)
    expect(getInput().className).toContain("ps-7")
    expect(getInput().nextElementSibling?.className).toContain("start-2")

    await view.rerender(<Input aria-label="Website" size="lg" prefix={<svg />} />)
    expect(getInput().className).toContain("ps-9")
    expect(getInput().nextElementSibling?.className).toContain("start-3.5")

    await view.unmount()
  })

  test("draws a number prefix as text", async () => {
    const { Input } = await import("./input")

    const view = await render(<Input aria-label="Phone" prefix={48} />)

    const prefix = getInput().nextElementSibling
    expect(prefix?.textContent).toBe("48")
    expect(prefix?.getAttribute("aria-hidden")).toBeNull()
    expect(getInput().className).toContain("ps-[calc(var(--input-prefix)+2px)]")

    await view.unmount()
  })
})
