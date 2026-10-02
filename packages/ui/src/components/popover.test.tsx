import { describe, expect, test } from "bun:test"
import { registerDom, render } from "../test-dom"

registerDom()

/** Whether either root element hides its overflow, which is how Base UI locks the page. */
function isPageLocked() {
  return [document.documentElement, document.body].some(
    element => element.style.overflowY === "hidden",
  )
}

describe("Popover", () => {
  test("locks the page's scroll while open, and covers the page with its backdrop", async () => {
    const { Popover, PopoverContent, PopoverTrigger } = await import("./popover")

    const view = await render(
      <Popover open>
        <PopoverTrigger>Pick</PopoverTrigger>
        <PopoverContent>Body</PopoverContent>
      </Popover>,
    )

    expect(isPageLocked()).toBe(true)
    expect(document.querySelector('[role="presentation"].touch-none')).not.toBeNull()

    await view.unmount()
  })
})
