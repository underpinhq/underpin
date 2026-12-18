import { expect, fn, screen, waitFor } from "storybook/test"
import { expectOpen } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { DeleteIcon } from "../../lib/icons"
import { Button } from "../primitives/button"
import { BulkActionBar } from "./bulk-action-bar"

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

export const CustomLabel = meta.story({ args: { count: 1_204, label: "1,204 sites selected" } })

/** The live region stays mounted so screen readers can announce the first selection. */
export const NothingSelected = meta.story({
  args: { count: 0 },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("region", { name: "Selection" })).toBeNull()
  },
})

/** Simulates the available width on a 320px screen. */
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
