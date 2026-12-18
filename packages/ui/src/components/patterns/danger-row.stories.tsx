import { expect, fn, screen } from "storybook/test"
import { NORTHWIND } from "../../../.storybook/fixtures"
import { expectOpen } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { Card } from "../primitives/card"
import { DangerRow } from "./danger-row"

const meta = preview.meta({
  component: DangerRow,
  args: {
    label: "Delete site",
    description: "Deletes the site, its statistics and its settings.",
    trigger: "Delete site…",
    title: "Delete Northwind?",
    confirmDescription: "Its reports and settings go with it.",
    action: "Delete site",
    onConfirm: fn(),
    onOpenChange: fn(),
  },
  parameters: {
    // Isolate open confirmations so they cannot cover other stories.
    docs: { story: { inline: false, iframeHeight: "420px" } },
  },
  decorators: [
    Story => (
      <Card className="w-160 max-w-story px-5">
        <Story />
      </Card>
    ),
  ],
})

export const Default = meta.story({})

export const Opening = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete site…" }))
    await expectOpen("alertdialog", "Delete Northwind?")
    await expect(args.onOpenChange).toHaveBeenCalledWith(true)
  },
})

export const TypedConfirmation = meta.story({
  args: { open: true, confirm: { text: NORTHWIND.domain } },
  play: async () => {
    await expectOpen("alertdialog", "Delete Northwind?")
    await expect(screen.getByRole("button", { name: "Delete site" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
  },
})

export const DisabledWithReason = meta.story({
  args: { disabledReason: "Only owners can delete a site." },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Delete site…" })).toHaveAccessibleDescription(
      "Only owners can delete a site.",
    )
  },
})

export const Loading = meta.story({
  args: { isLoading: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Delete site…" })).toBeDisabled()
  },
})

/** Retry replaces the action if its required data fails to load. */
export const ErrorState = meta.story({
  name: "Error",
  args: { onRetry: fn(), errorTitle: "Couldn’t load your role" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  },
})
