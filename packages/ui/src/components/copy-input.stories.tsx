import { expect, fn, type MockInstance, spyOn } from "storybook/test"
import { withTooltips } from "../../.storybook/decorators"
import preview from "../../.storybook/preview"
import { CopyInput } from "./copy-input"

/** The browser's clipboard is replaced in each story, as in `CopyButton`'s. */
/** The clipboard's `writeText`, replaced before each story. */
let writeText: MockInstance<Clipboard["writeText"]>

const meta = preview.meta({
  component: CopyInput,
  args: {
    value: "https://acme.com/share/9f2c41",
    "aria-label": "Share link",
    onCopied: fn(),
  },
  decorators: [
    withTooltips,
    // A field fills its container, so each story gives it the width of a form column.
    Story => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
  beforeEach() {
    writeText = spyOn(navigator.clipboard, "writeText").mockResolvedValue()
    return () => writeText.mockRestore()
  },
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("textbox", { name: "Share link" })).toHaveAttribute("readonly")
    await userEvent.click(canvas.getByRole("button", { name: "Copy to clipboard" }))
    await expect(writeText).toHaveBeenCalledWith(args.value)
    await expect(args.onCopied).toHaveBeenCalledOnce()
  },
})

/** The field shows a shorter form, and the button still copies the whole value. */
export const ShortDisplay = meta.story({
  args: { display: "acme.com/share/9f2c41" },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("textbox")).toHaveValue("acme.com/share/9f2c41")
    await userEvent.click(canvas.getByRole("button", { name: "Copy to clipboard" }))
    await expect(writeText).toHaveBeenCalledWith("https://acme.com/share/9f2c41")
  },
})

/** When the browser refuses the copy, the text is selected for a copy by hand. */
export const Failed = meta.story({
  beforeEach() {
    writeText.mockRejectedValue(new Error("Denied"))
  },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Share link" })
    await userEvent.click(canvas.getByRole("button", { name: "Copy to clipboard" }))
    await expect(field).toHaveFocus()
  },
})

export const Monospace = meta.story({
  args: { value: "sk_live_51NcXf2kq8", "aria-label": "Secret key", className: "font-mono text-xs" },
})
