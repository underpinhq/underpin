import { expect, fn } from "storybook/test"
import { withStoryWidth } from "../../../.storybook/decorators"
import { COVER_IMAGE } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { CoverImageField } from "./cover-image-field"

const meta = preview.meta({
  component: CoverImageField,
  args: { onAdd: fn(), onReplace: fn(), onRemove: fn() },
  decorators: [withStoryWidth("w-120")],
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add cover image" }))
    await expect(args.onAdd).toHaveBeenCalledOnce()
  },
})

export const DragOver = meta.story({ args: { dragOver: true } })

export const Filled = meta.story({
  args: { src: COVER_IMAGE, alt: "The mountains at dusk" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Remove" }))
    await expect(args.onRemove).toHaveBeenCalledOnce()
  },
})

/** Controls stay in place during upload to preserve focus. */
export const Uploading = meta.story({
  args: { src: COVER_IMAGE, alt: "The mountains at dusk", uploading: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Replace" }))
    await expect(args.onReplace).not.toHaveBeenCalled()
  },
})

export const UploadingEmpty = meta.story({ args: { uploading: true } })

export const Invalid = meta.story({ args: { "aria-invalid": true } })

export const Disabled = meta.story({
  args: { src: COVER_IMAGE, alt: "The mountains at dusk", disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Remove" })).toBeDisabled()
  },
})
