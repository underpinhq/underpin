import { expect, fn, screen, waitFor } from "storybook/test"
import preview from "../../.storybook/preview"
import { Button } from "./button"
import { DisabledReason } from "./disabled-reason"

const REASON = "Only owners can delete a site."

const meta = preview.meta({
  component: DisabledReason,
  args: {
    reason: REASON,
    children: (
      <Button tone="danger" disabled onClick={fn()}>
        Delete site
      </Button>
    ),
  },
})

/**
 * The control keeps focus and the pointer, and a click shows the reason instead of running.
 * The reason is also read with the control.
 */
export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Delete site" })
    await expect(button).toHaveAttribute("aria-disabled", "true")
    await expect(button).toHaveAccessibleDescription(REASON)

    // The reason's own copy is hidden: the tooltip is the copy that shows.
    await userEvent.click(button)
    await waitFor(() =>
      expect(screen.getAllByText(REASON).find(element => !element.hidden)).toBeVisible(),
    )
  },
})

/** With no reason the control renders as it is. */
export const NoReason = meta.story({
  args: {
    reason: undefined,
    children: <Button tone="danger">Delete site</Button>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Delete site" })).not.toHaveAttribute(
      "aria-disabled",
    )
  },
})

/** The reason under the control rather than over it. */
export const Below = meta.story({
  args: { side: "bottom" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete site" }))
    await waitFor(() =>
      expect(screen.getAllByText(REASON).find(element => !element.hidden)).toBeVisible(),
    )
  },
})
