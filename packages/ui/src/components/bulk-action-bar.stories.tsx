import { expect, fn, screen, waitFor } from "storybook/test"
import { expectOpen } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import { DeleteIcon } from "../lib/icons"
import { BulkActionBar } from "./bulk-action-bar"
import { Button } from "./button"

/** The bar floats at the bottom centre of the page, so the stories fill the frame. */
const meta = preview.meta({
  component: BulkActionBar,
  args: {
    count: 3,
    onClear: fn(),
    children: (
      <>
        <Button variant="ghost" size="sm">
          Archive
        </Button>
        <Button variant="ghost" size="sm" tone="danger" prefix={<DeleteIcon />}>
          Delete
        </Button>
      </>
    ),
  },
  parameters: { layout: "fullscreen" },
  decorators: [
    Story => (
      <div className="h-60">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const bar = canvas.getByRole("region", { name: "Selection" })
    await expect(bar).toHaveTextContent("3 selected")
    await userEvent.click(canvas.getByRole("button", { name: "Clear selection" }))
    await expect(args.onClear).toHaveBeenCalledOnce()
  },
})

/** The caller formats the count, here with the noun. */
export const CustomLabel = meta.story({ args: { count: 1_204, label: "1,204 sites selected" } })

/** Nothing selected: the bar is gone, and only its empty live region stays mounted. */
export const NothingSelected = meta.story({
  args: { count: 0 },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("region", { name: "Selection" })).toBeNull()
  },
})

/** The space left by the two page gutters at a width of 320px. */
export const Narrow = meta.story({
  args: { className: "max-w-72", count: 1204, label: "1,204 matching sites selected" },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const bar = canvas.getByRole("region", { name: "Selection" })
    await expect(canvasElement.querySelector("[aria-live]")).toHaveTextContent(
      "1,204 matching sites selected",
    )
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Clear selection" })).toBeVisible(),
    )
    const more = await canvas.findByRole("button", { name: "Selection actions" })
    await expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth)
    await userEvent.click(more)
    await expectOpen("dialog", "Selection actions")
    await expect(screen.getByRole("button", { name: "Archive" })).toBeVisible()
    await expect(screen.getByRole("button", { name: "Delete" })).toBeVisible()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(more).toHaveFocus())
  },
})
