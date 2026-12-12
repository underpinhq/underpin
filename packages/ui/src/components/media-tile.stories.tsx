import { expect, fn } from "storybook/test"
import { COVER_IMAGE, NORTHWIND, SCREENSHOT_IMAGE } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { MoreIcon } from "../lib/icons"
import { Button } from "./button"
import { MediaAddTile, MediaTile } from "./media-tile"

const meta = preview.meta({
  component: MediaTile,
  subcomponents: { MediaAddTile },
  args: { src: COVER_IMAGE, caption: "The mountains at dusk" },
  // A tile is one cell of a gallery grid, as wide as the columns a story sets.
  decorators: [
    (Story, { parameters }) => (
      <div className={parameters.galleryColumns === 2 ? "w-150" : "w-72"}>
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({})

/** The gallery’s cover, and the menu trigger shown on hover and focus. */
export const Cover = meta.story({
  args: {
    cover: true,
    actions: (
      <Button variant="secondary" size="xs" prefix={<MoreIcon />} aria-label="Image actions" />
    ),
  },
})

/** A capture of the website. */
export const Capture = meta.story({
  args: { src: SCREENSHOT_IMAGE, caption: undefined, alt: NORTHWIND.domain, capture: true },
})

/** A video: the play button and its provider’s badge. */
export const Video = meta.story({
  args: { src: SCREENSHOT_IMAGE, caption: "Product tour", provider: "YouTube" },
})

export const Waiting = meta.story({ args: { status: "waiting" } })

export const Uploading = meta.story({
  args: { status: "uploading" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Uploading…")
  },
})

/** A failed upload says why and offers a retry. */
export const ErrorState = meta.story({
  name: "Error",
  args: { status: "error", message: "The file is over 10 MB.", onRetry: fn() },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  },
})

/** A gallery's tiles with the add tile last, the tile that adds media and opens the picker. */
export const AddTile = meta.type<{ args: { dragOver: boolean; onAdd: () => void } }>().story({
  args: { dragOver: false, onAdd: fn() },
  parameters: { galleryColumns: 2 },
  render: ({ dragOver, onAdd, ...args }) => (
    <div className="grid grid-cols-2 gap-2">
      <MediaTile {...args} />
      <MediaAddTile hint="PNG, JPG or a video link" dragOver={dragOver} onClick={onAdd} />
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Add media|Drop to upload/ }))
    await expect(args.onAdd).toHaveBeenCalledOnce()
  },
})

/** Files held over the add tile. */
export const AddTileDragOver = AddTile.extend({ args: { dragOver: true } })

export const NarrowVideo = Cover.extend({
  args: { provider: "YouTube", caption: "Product tour", className: "w-40" },
  play: async ({ canvas }) => {
    const actions = canvas.getByRole("button", { name: "Image actions" })
    actions.focus()
    await expect(actions).toHaveFocus()
    const cover = canvas.getByText("Cover")
    await expect(cover).toBeVisible()
    await expect(cover.getBoundingClientRect().right).toBeLessThan(
      actions.getBoundingClientRect().left,
    )
    await expect(canvas.getByText("YouTube ·")).toBeVisible()
  },
})
