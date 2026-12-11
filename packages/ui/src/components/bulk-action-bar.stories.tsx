import { expect, fn } from "storybook/test"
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
