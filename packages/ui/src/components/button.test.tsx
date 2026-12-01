import { describe, expect, test } from "bun:test"
import { registerDom, render } from "../test-dom"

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
})
