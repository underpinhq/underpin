import { expect, fn, screen, waitFor } from "storybook/test"
import preview from "../../../.storybook/preview"
import { Button } from "./button"
import { DisabledReason } from "./disabled-reason"

const REASON = "Only owners can delete a site."

// The caller disables the control whenever a reason is present.
const meta = preview.type<{ args: { onClick: () => void } }>().meta({
  component: DisabledReason,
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

// Wait for the visible tooltip. The accessible description stays hidden.
async function expectReason() {
  await waitFor(() =>
    expect(screen.getAllByText(REASON).find(element => !element.hidden)).toBeVisible(),
  )
}

/** Keyboard users can focus the control to hear why it is unavailable. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Delete site" })
    await expect(button).toHaveAttribute("aria-disabled", "true")
    await expect(button).toHaveAccessibleDescription(REASON)
  },
})

/** Clicking shows the reason without running the action. */
export const Clicked = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete site" }))
    await expectReason()
    await expect(args.onClick).not.toHaveBeenCalled()
  },
})

export const NoReason = meta.story({
  args: { reason: undefined },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete site" }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
})

export const Below = meta.story({
  args: { side: "bottom" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete site" }))
    await expectReason()
  },
})
