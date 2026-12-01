import { afterEach, describe, expect, test } from "bun:test"
import { registerDom, render } from "../test-dom"

registerDom()

const MAC_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15"
const WINDOWS_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"

const original = Object.getOwnPropertyDescriptor(navigator, "userAgent")

function useAgent(agent: string) {
  Object.defineProperty(navigator, "userAgent", { configurable: true, get: () => agent })
}

afterEach(() => {
  if (original) Object.defineProperty(navigator, "userAgent", original)
})

function readCap() {
  const cap = document.querySelector("kbd")
  if (!cap) throw new Error("No key cap")
  return {
    spoken: cap.querySelector(".sr-only")?.textContent,
    shown: [...cap.querySelectorAll('[aria-hidden="true"]')].map(part => part.textContent),
  }
}

describe("Kbd keys", () => {
  test("draws mod as ⌘ on a Mac and says Command", async () => {
    useAgent(MAC_AGENT)
    const { Kbd } = await import("./kbd")

    const view = await render(<Kbd keys={["mod", "s"]} />)

    expect(readCap()).toEqual({ spoken: "Command S", shown: ["⌘", "S"] })

    await view.unmount()
  })

  test("draws mod as Ctrl elsewhere, says Control, and spaces the word from its key", async () => {
    useAgent(WINDOWS_AGENT)
    const { Kbd } = await import("./kbd")

    const view = await render(<Kbd keys="mod+s" />)

    expect(readCap()).toEqual({ spoken: "Control S", shown: ["Ctrl", "S"] })
    expect(document.querySelector("kbd")?.className).toContain("gap-[0.35em]")

    await view.unmount()
  })

  test("names meta, the arrows and enter per platform", async () => {
    useAgent(WINDOWS_AGENT)
    const { Kbd } = await import("./kbd")

    const view = await render(<Kbd keys={["meta", "enter"]} />)
    expect(readCap()).toEqual({ spoken: "Windows Enter", shown: ["Win", "↵"] })

    useAgent(MAC_AGENT)
    await view.rerender(<Kbd keys={["shift", "up"]} />)
    expect(readCap()).toEqual({ spoken: "Shift Up arrow", shown: ["⇧", "↑"] })

    await view.unmount()
  })

  test("still takes its keys as children", async () => {
    const { Kbd } = await import("./kbd")

    const view = await render(<Kbd shift>K</Kbd>)

    expect(document.querySelector("kbd")?.textContent).toBe("⇧K")

    await view.unmount()
  })
})
