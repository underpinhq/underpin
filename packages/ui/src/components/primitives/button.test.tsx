import { describe, expect, test } from "bun:test"
import { registerDom, render } from "../../test-dom"

registerDom()

function getLabel() {
  const label = [...document.querySelectorAll("button > span")].find(
    span => span.textContent === "Schedule…",
  )
  if (!label) throw new Error("No label")
  return label
}

describe("Button", () => {
  test("keeps a label beside a prefix at its own width, so a stretched button centres it", async () => {
    const { Button } = await import("./button")

    const view = await render(
      <Button className="w-full" prefix={<svg />}>
        Schedule…
      </Button>,
    )

    expect(getLabel().className).not.toContain("flex-1")
    expect(document.querySelector("button")?.className).toContain("justify-center")

    await view.unmount()
  })

  test("lets the label fill the row beside a suffix, so the suffix sits at the far edge", async () => {
    const { Button } = await import("./button")

    const view = await render(
      <Button className="w-full" prefix={<svg />} suffix={<svg />}>
        Schedule…
      </Button>,
    )

    expect(getLabel().className).toContain("flex-1")

    await view.unmount()
  })

  test("keeps the suffix as the last element while pending, so its `last:` inset holds", async () => {
    const { Button } = await import("./button")

    const view = await render(
      <Button isPending suffix={<kbd />}>
        Save
      </Button>,
    )

    const button = document.querySelector("button")
    expect(button?.lastElementChild?.tagName).toBe("KBD")
    expect(button?.lastElementChild?.className).toContain("last:-me-0.5")
    expect(button?.querySelector(".animate-spin")).not.toBeNull()

    await view.unmount()
  })

  test("draws the spinner in the prefix's place while pending, so the prefix keeps its `first:` inset", async () => {
    const { Button } = await import("./button")

    const view = await render(
      <Button isPending prefix={<kbd />} suffix={<kbd />}>
        Save
      </Button>,
    )

    const button = document.querySelector("button")
    const first = button?.firstElementChild
    expect(first?.getAttribute("class")).toContain("animate-spin")
    expect(first?.getAttribute("class")).toContain("first:-ms-0.5")
    expect(button?.lastElementChild?.tagName).toBe("KBD")
    expect(button?.querySelectorAll(".animate-spin").length).toBe(1)

    await view.unmount()
  })
})
