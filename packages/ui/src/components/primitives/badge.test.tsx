import { describe, expect, test } from "bun:test"
import { listAxeViolations, registerDom, render } from "../../test-dom"

registerDom()

function getDot() {
  const dot = document.querySelector<HTMLElement>("[data-badge] [aria-hidden=true]")
  if (!dot) throw new Error("No dot")
  return dot
}

describe("Badge", () => {
  test("leads with a dot in its tone on a neutral outline shell, hidden from screen readers", async () => {
    const { Badge } = await import("./badge")

    const view = await render(
      <Badge data-badge tone="success" variant="outline" dot>
        Published
      </Badge>,
    )

    const dot = getDot()
    expect(dot.className).toContain("text-success")
    expect(document.querySelector("[data-badge]")?.className).toContain("border-edge")
    expect(dot.className).toContain("size-1.5")
    expect(dot.getAttribute("aria-hidden")).toBe("true")
    expect(document.body.textContent).toBe("Published")
    expect(await listAxeViolations()).toEqual([])

    await view.unmount()
  })

  test("tints a soft badge in its tone, with the same 6px dot on a large badge", async () => {
    const { Badge } = await import("./badge")

    const view = await render(
      <Badge data-badge tone="brand" size="lg" dot>
        Featured
      </Badge>,
    )

    expect(document.querySelector("[data-badge]")?.className).toContain("bg-brand-subtle")
    expect(getDot().className).toContain("text-brand")
    expect(getDot().className).toContain("size-1.5")

    await view.unmount()
  })

  test("takes the label's colour on a solid badge", async () => {
    const { Badge } = await import("./badge")

    const view = await render(
      <Badge data-badge tone="danger" variant="solid" dot>
        Failed
      </Badge>,
    )

    expect(document.querySelector("[data-badge]")?.className).toContain("bg-danger")
    expect(getDot().className).toContain("text-current")
    expect(getDot().className).not.toContain("text-danger")

    await view.unmount()
  })

  test("pulses for a live status", async () => {
    const { Badge } = await import("./badge")

    const view = await render(
      <Badge data-badge dot pulse>
        Live
      </Badge>,
    )

    expect(document.querySelector(".animate-ping")).not.toBeNull()

    await view.unmount()
  })

  test("places both static and pulsing dots directly beside the label", async () => {
    const { Badge } = await import("./badge")
    const view = await render(
      <div>
        <Badge dot suffix={<svg />}>
          Live
        </Badge>
        <Badge dot pulse suffix={<svg />}>
          Live
        </Badge>
      </div>,
    )

    const [still, live] = document.querySelectorAll("span:has(> svg)")
    for (const badge of [still, live]) {
      expect(badge?.firstElementChild?.getAttribute("aria-hidden")).toBe("true")
      expect(badge?.lastElementChild?.getAttribute("class")).toContain("-me-0.5")
    }
    await view.unmount()
  })

  test("takes a dot or a prefix, never both", async () => {
    const { Badge } = await import("./badge")

    // @ts-expect-error A dot takes the prefix's place, so the two are rejected together.
    const both = <Badge dot prefix={<svg />} />
    // @ts-expect-error A pulse needs a dot to glow around.
    const pulseAlone = <Badge pulse />

    const view = await render(
      <Badge data-badge prefix={<svg data-prefix />}>
        Label
      </Badge>,
    )

    expect([both, pulseAlone]).toHaveLength(2)
    expect(document.querySelector("[data-prefix]")).not.toBeNull()

    await view.unmount()
  })
})
