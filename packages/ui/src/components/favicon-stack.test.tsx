import { describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render } from "../test-dom"

registerDom()

const SITES = [
  "figma.com",
  "sketch.com",
  "framer.com",
  "penpot.app",
  "lunacy.app",
  "zeplin.io",
].map(name => ({ name }))

describe("FaviconStack", () => {
  test("draws four icons and counts the rest", async () => {
    const { FaviconStack } = await import("./favicon-stack")

    const view = await render(<FaviconStack items={SITES} />)

    expect(document.body.textContent).toBe("FSFP+2")

    await view.unmount()
  })

  test("counts from `total` when the items are only the first few", async () => {
    const { FaviconStack } = await import("./favicon-stack")

    const view = await render(<FaviconStack items={SITES.slice(0, 4)} total={16} size="md" />)

    expect(document.body.textContent?.endsWith("+12")).toBe(true)

    await view.unmount()
  })

  test("drops the count when every icon fits", async () => {
    const { FaviconStack } = await import("./favicon-stack")

    const view = await render(<FaviconStack items={SITES.slice(0, 3)} />)

    expect(document.body.textContent).toBe("FSF")

    await view.unmount()
  })

  test("is hidden from assistive tech unless it is labelled", async () => {
    const { FaviconStack } = await import("./favicon-stack")

    const view = await render(<FaviconStack items={SITES} />)
    expect(document.querySelector('[aria-hidden="true"]')).not.toBeNull()

    await view.rerender(<FaviconStack items={SITES} label="Used by 6 tools" />)
    expect(document.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe(
      "Used by 6 tools",
    )
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })
})
