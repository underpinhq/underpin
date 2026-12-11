import { expect, fn, screen, waitFor } from "storybook/test"
import preview from "../../.storybook/preview"
import { Button } from "./button"
import { DisabledReason } from "./disabled-reason"

const REASON = "Only owners can delete a site."

/**
 * The control is handed over as a product writes it: disabled while it has a reason
 * (`disabled={!!reason}`), with its own click handler.
 */
const meta = preview.type<{ args: { onClick: () => void } }>().meta({
  component: DisabledReason,
  // The control is built in `render`, around the handler.
  args: { reason: REASON, children: <Button />, onClick: fn() },
  parameters: { controls: { exclude: ["children"] } },
  render: ({ onClick, ...args }) => (
    <DisabledReason {...args}>
      <Button tone="danger" disabled={!!args.reason} onClick={onClick}>
        Delete site
      </Button>
    </DisabledReason>
  ),
})

/** Waits for the tooltip that shows the reason. The reason's own copy stays hidden. */
async function expectReason() {
  await waitFor(() =>
    expect(screen.getAllByText(REASON).find(element => !element.hidden)).toBeVisible(),
  )
}

/** The control keeps focus and the pointer, and reads the reason with its name. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Delete site" })
    await expect(button).toHaveAttribute("aria-disabled", "true")
    await expect(button).toHaveAccessibleDescription(REASON)
  },
})

/** A click shows the reason instead of running the control. */
export const Clicked = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete site" }))
    await expectReason()
    await expect(args.onClick).not.toHaveBeenCalled()
  },
})

/** With no reason the control renders as it is, and runs. */
export const NoReason = meta.story({
  args: { reason: undefined },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete site" }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
})

/** The reason under the control rather than over it. */
export const Below = meta.story({
  args: { side: "bottom" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete site" }))
    await expectReason()
  },
})
