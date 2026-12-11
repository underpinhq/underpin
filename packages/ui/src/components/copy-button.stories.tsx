import { expect, fn, type MockInstance, spyOn } from "storybook/test"
import { expectTooltip, withTooltips } from "../../.storybook/decorators"
import preview from "../../.storybook/preview"
import { CopyButton } from "./copy-button"

/**
 * The browser's clipboard is replaced in each story, so a copy never depends on the test
 * browser's permissions, and the failed state can be shown on purpose.
 */
/** The clipboard's `writeText`, replaced before each story. */
let writeText: MockInstance<Clipboard["writeText"]>

const meta = preview.meta({
  component: CopyButton,
  args: { value: "pk_live_4f9a2c81", onCopy: fn(), onCopyError: fn() },
  decorators: [withTooltips],
  beforeEach() {
    writeText = spyOn(navigator.clipboard, "writeText").mockResolvedValue()
    return () => writeText.mockRestore()
  },
})

/** Icon-only, with a tooltip. */
export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Copy to clipboard" }))
    await expect(writeText).toHaveBeenCalledWith("pk_live_4f9a2c81")
    await expect(args.onCopy).toHaveBeenCalledOnce()
    await expect(canvas.getByRole("status")).toHaveTextContent("Copied")
    await expectTooltip("Copied")
  },
})

export const WithLabel = meta.story({
  args: { label: "Copy key" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Copy key/ }))
    await expect(canvas.getByRole("status")).toHaveTextContent("Copied")
  },
})

/** The browser refused the copy. */
export const Failed = meta.story({
  args: { label: "Copy key" },
  beforeEach() {
    writeText.mockRejectedValue(new Error("Denied"))
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Copy key/ }))
    await expect(args.onCopyError).toHaveBeenCalledOnce()
    await expect(canvas.getByRole("status")).toHaveTextContent("Copy failed")
  },
})

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Copy to clipboard" })).toBeDisabled()
  },
})
