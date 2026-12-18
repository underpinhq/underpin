import { describe, expect, test } from "bun:test"
import { registerDom, render } from "../../test-dom"

registerDom()

describe("Textarea", () => {
  test.each([
    ["sm", "px-2", "py-1", "text-copy"],
    ["md", "px-3", "py-1.5", "text-copy"],
    ["lg", "px-3.5", "py-1.75", "text-sm"],
  ] as const)("matches the preview at size %s", async (size, horizontal, vertical, text) => {
    const { Textarea, textareaVariants } = await import("./textarea")
    const view = await render(<Textarea size={size} />)

    const classes = textareaVariants({ size })
    expect(document.querySelector("textarea")?.className).toBe(classes)
    expect(classes.split(" ")).toEqual(expect.arrayContaining([horizontal, vertical, text]))

    await view.unmount()
  })

  test("defaults to a medium field that grows with its content", async () => {
    const { textareaVariants } = await import("./textarea")
    const classes = textareaVariants()
    expect(classes).toBe(textareaVariants({ size: "md" }))
    expect(classes.split(" ")).toEqual(
      expect.arrayContaining([
        "bg-field",
        "border-edge-strong",
        "max-h-80",
        "overflow-y-auto",
        "resize-none",
        "field-sizing-content",
      ]),
    )
  })

  test("lets callers override the text and layout", async () => {
    const { Textarea, textareaVariants } = await import("./textarea")

    const className = "text-sm py-3 max-h-none overflow-y-visible"
    const view = await render(<Textarea className={className} />)
    const classes = textareaVariants({ className })
    expect(document.querySelector("textarea")?.className).toBe(classes)
    expect(classes.split(" ")).toEqual(expect.arrayContaining(className.split(" ")))
    expect(classes).not.toMatch(/text-copy|py-1\.5|max-h-80|overflow-y-auto/)

    await view.unmount()
  })

  test("styles `bordered` rather than passing it to the element", async () => {
    const { Textarea } = await import("./textarea")

    const view = await render(<Textarea aria-label="Note" bordered={false} />)

    expect(document.querySelector("textarea")?.hasAttribute("bordered")).toBe(false)

    await view.unmount()
  })
})
