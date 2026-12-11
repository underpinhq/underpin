import { expect, fn } from "storybook/test"
import { COVER_IMAGE, SCREENSHOT_IMAGE } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { MoreIcon } from "../lib/icons"
import { Button } from "./button"
import { MediaAddTile, MediaTile } from "./media-tile"

const meta = preview.meta({
  component: MediaTile,
  subcomponents: { MediaAddTile },
  args: { src: COVER_IMAGE, caption: "The mountains at dusk" },
  // A tile is one cell of a gallery grid.
  decorators: [
    Story => (
      <div className="w-72">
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
  args: { src: SCREENSHOT_IMAGE, caption: undefined, alt: "northwind.io", capture: true },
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

/** The tile that adds media: the last of a gallery, or the whole field while it is empty. */
export const AddTile = meta.story({
  render: () => <MediaAddTile hint="PNG, JPG or a video link" onClick={fn()} />,
})

/** Files held over the add tile. */
export const AddTileDragOver = meta.story({
  render: () => <MediaAddTile dragOver hint="PNG, JPG or a video link" />,
})
