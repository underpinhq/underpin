import { describe, expect, test } from "bun:test"
import { registerDom, render } from "../test-dom"

registerDom()

/** The text of the marks a screen reader can reach. */
function findShownText() {
  return [...document.querySelectorAll('[aria-hidden="false"]')].map(mark => mark.textContent)
}

describe("IconSwap", () => {
  test("shows `to` while active and `from` otherwise", async () => {
    const { IconSwap } = await import("./icon-swap")

    const view = await render(<IconSwap active={false} from="A" to="B" />)
    expect(findShownText()).toEqual(["A"])

    await view.rerender(<IconSwap active from="A" to="B" />)
    expect(findShownText()).toEqual(["B"])

    await view.unmount()
  })

  test("shows the mark `value` names out of a set", async () => {
    const { IconSwap } = await import("./icon-swap")
    const marks = { queued: "Q", running: "R", failed: "F" }

    const view = await render(<IconSwap value="running" marks={marks} />)
    expect(findShownText()).toEqual(["R"])
    expect(document.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2)

    await view.unmount()
  })
})
