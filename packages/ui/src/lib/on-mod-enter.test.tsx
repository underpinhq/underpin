import { afterEach, describe, expect, mock, test } from "bun:test"
import { registerDom, render } from "../test-dom"
import { onModEnter } from "./shortcuts"

registerDom()

const original = Object.getOwnPropertyDescriptor(navigator, "userAgent")

afterEach(() => {
  if (original) Object.defineProperty(navigator, "userAgent", original)
  else Reflect.deleteProperty(navigator, "userAgent")
})

describe("onModEnter", () => {
  test.each([
    { platform: "Macintosh", ctrlKey: false, metaKey: true },
    { platform: "Windows", ctrlKey: true, metaKey: false },
  ])(
    "only the inner field handles the platform shortcut on $platform",
    async ({ platform, ctrlKey, metaKey }) => {
      Object.defineProperty(navigator, "userAgent", { configurable: true, value: platform })
      const { Popover, PopoverContent } = await import("../components/primitives/popover")
      const submit = mock(() => {})
      const outer = mock(() => {})
      const view = await render(
        <Popover open>
          <PopoverContent onKeyDown={onModEnter(outer)}>
            <textarea aria-label="Note" onKeyDown={onModEnter(submit)} />
          </PopoverContent>
        </Popover>,
      )
      const field = document.querySelector("textarea")
      if (!field) throw new Error("Missing textarea")

      function press(init: KeyboardEventInit) {
        const event = new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
          ...init,
        })
        field?.dispatchEvent(event)
        return event.defaultPrevented
      }

      expect(press({ ctrlKey: !ctrlKey, metaKey: !metaKey })).toBe(false)
      expect(press({ ctrlKey, metaKey, isComposing: true })).toBe(false)
      expect(press({ ctrlKey, metaKey, key: "a" })).toBe(false)
      expect(submit).not.toHaveBeenCalled()

      field.addEventListener("keydown", event => event.preventDefault(), { once: true })
      expect(press({ ctrlKey, metaKey })).toBe(true)
      expect(submit).not.toHaveBeenCalled()

      const bubble = mock(() => {})
      document.addEventListener("keydown", bubble)
      expect(press({ ctrlKey, metaKey })).toBe(true)
      document.removeEventListener("keydown", bubble)
      expect(bubble).not.toHaveBeenCalled()
      expect(submit).toHaveBeenCalledTimes(1)
      expect(submit).toHaveBeenCalledWith()
      expect(outer).not.toHaveBeenCalled()
      await view.unmount()
    },
  )
})
