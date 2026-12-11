import { expect, fn } from "storybook/test"
import { COVER_IMAGE } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { CoverImageField } from "./cover-image-field"

const meta = preview.meta({
  component: CoverImageField,
  args: { onAdd: fn(), onReplace: fn(), onRemove: fn() },
  // The field takes the width it is given, at the social card's ratio.
  decorators: [
    Story => (
      <div className="w-120 max-w-[calc(100vw-2rem)]">
        <Story />
      </div>
    ),
  ],
})

/** Empty: a dashed target that a click or a drop fills. */
export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add cover image" }))
    await expect(args.onAdd).toHaveBeenCalledOnce()
  },
})

/** Files held over the empty field. */
export const DragOver = meta.story({ args: { dragOver: true } })

export const Filled = meta.story({
  args: { src: COVER_IMAGE, alt: "The mountains at dusk" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Remove" }))
    await expect(args.onRemove).toHaveBeenCalledOnce()
  },
})

/** The local preview veiled while it uploads. Every control stays in place, locked. */
export const Uploading = meta.story({
  args: { src: COVER_IMAGE, alt: "The mountains at dusk", uploading: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Replace" }))
    await expect(args.onReplace).not.toHaveBeenCalled()
  },
})

/** A first file on its way, before there is a preview. */
export const UploadingEmpty = meta.story({ args: { uploading: true } })

export const Invalid = meta.story({ args: { "aria-invalid": true } })

export const Disabled = meta.story({
  args: { src: COVER_IMAGE, alt: "The mountains at dusk", disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Remove" })).toBeDisabled()
  },
})
