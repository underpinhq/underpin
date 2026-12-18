import { describe, expect, test } from "bun:test"
import { registerDom, render } from "../../test-dom"

registerDom()

describe("CodeBlock", () => {
  test("takes focus only when it scrolls sideways", async () => {
    const { CodeBlock } = await import("./code-block")

    const view = await render(
      <>
        <CodeBlock>scrolls</CodeBlock>
        <CodeBlock wrap>wraps</CodeBlock>
      </>,
    )

    const [scrolls, wraps] = document.querySelectorAll("pre")
    expect(scrolls?.tabIndex).toBe(0)
    expect(wraps?.hasAttribute("tabindex")).toBe(false)

    await view.unmount()
  })

  test("shows a copy button only when given the text to copy", async () => {
    const { CodeBlock } = await import("./code-block")

    const view = await render(
      <>
        <CodeBlock>plain</CodeBlock>
        <CodeBlock copyValue="npm i">npm i</CodeBlock>
      </>,
    )

    expect(document.querySelectorAll("button")).toHaveLength(1)

    await view.unmount()
  })
})
