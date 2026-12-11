import { expect, fn, screen } from "storybook/test"
import { NORTHWIND, type Site } from "../../.storybook/fixtures"
import { expectOpen, enterText } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import { Button } from "./button"
import { ConfirmDialog, ConfirmItemDialog } from "./confirm-dialog"
import { Label } from "./label"
import { Textarea } from "./textarea"

/**
 * Each story opens its confirmation with the page, through `open`, so it shows without a click.
 * The popup renders in a portal: query it through `screen`.
 */
const meta = preview.meta({
  component: ConfirmDialog,
  subcomponents: { ConfirmItemDialog },
  args: {
    open: true,
    title: "Delete this share link?",
    description: "Anyone who has it loses access to the dashboard.",
    action: "Delete share link",
    onConfirm: fn(),
    onOpenChange: fn(),
  },
  parameters: {
    // An open dialog covers the docs page, so each story renders in its own frame there.
    docs: { story: { inline: false, iframeHeight: "420px" } },
  },
})

/** A confirmation closes only through Cancel, Escape or the action, so its header has no X. */
async function expectNoHeaderClose() {
  await expect(screen.queryByRole("button", { name: "Close" })).toBeNull()
}

export const Default = meta.story({
  play: async ({ args, userEvent }) => {
    await expectOpen("alertdialog", "Delete this share link?")
    await expectNoHeaderClose()
    await userEvent.click(screen.getByRole("button", { name: "Delete share link" }))
    await expect(args.onConfirm).toHaveBeenCalledOnce()
  },
})

/** For something nothing brings back: the name is typed before the action unlocks. */
export const TypedConfirmation = meta.story({
  args: {
    title: "Delete Northwind?",
    description: "Its reports and settings go with it.",
    action: "Delete site",
    confirm: { text: NORTHWIND.domain },
  },
  play: async ({ args, userEvent }) => {
    await expectOpen("alertdialog", "Delete Northwind?")
    await expectNoHeaderClose()
    function action() {
      return screen.getByRole("button", { name: "Delete site" })
    }
    await expect(action()).toHaveAttribute("aria-disabled", "true")

    // The button remounts without its reason, so each step finds it again.
    await enterText(userEvent, screen.getByRole("textbox"), NORTHWIND.domain)
    await expect(action()).not.toHaveAttribute("aria-disabled")
    await userEvent.click(action())
    await expect(args.onConfirm).toHaveBeenCalledOnce()
  },
})

/** A neutral action, for a change that can be undone. */
export const Neutral = meta.story({
  args: {
    title: "Archive Northwind?",
    description: "It stops counting visits. You can restore it from the archive.",
    action: "Archive site",
    tone: "neutral",
  },
  play: async () => {
    await expectOpen("alertdialog", "Archive Northwind?")
  },
})

/** A field of its own under the description, with a reason the action waits for it. */
export const WithFields = meta.story({
  args: {
    title: "Reject this payout?",
    description: "The affiliate gets an email with your reason.",
    action: "Reject payout",
    confirm: { disabledReason: "Give a reason first." },
    children: (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm-reason">Reason</Label>
        <Textarea id="confirm-reason" rows={3} />
      </div>
    ),
  },
  play: async () => {
    await expectOpen("alertdialog", "Reject this payout?")
    await expect(screen.getByRole("button", { name: "Reject payout" })).toHaveAccessibleDescription(
      "Give a reason first.",
    )
  },
})

/** The action is running: the dialog cannot be dismissed until it settles. */
export const Pending = meta.story({
  args: { isPending: true },
  play: async ({ args, userEvent }) => {
    const dialog = await expectOpen("alertdialog", "Delete this share link?")
    // Focused directly, so the key reaches the dialog in a docs page's frame too.
    dialog.focus()
    await userEvent.keyboard("{Escape}")
    await expect(args.onOpenChange).not.toHaveBeenCalled()
    await expect(dialog).toBeVisible()
    await expect(screen.getByRole("button", { name: "Delete share link" })).toHaveAttribute(
      "aria-busy",
      "true",
    )
  },
})

/** Opened by its own trigger, for a dialog not driven by `open`. This one takes a click. */
export const WithTrigger = meta.story({
  args: {
    open: undefined,
    trigger: (
      <Button variant="secondary" tone="danger">
        Delete share link
      </Button>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete share link" }))
    await expectOpen("alertdialog", "Delete this share link?")
    await expectNoHeaderClose()
  },
})

/**
 * `ConfirmItemDialog`, for one item of a list: open while `item` is set, its text worded from the
 * item, which stays on screen through the close.
 */
export const ForItem = meta.type<{ args: { item: Site | null } }>().story({
  args: { item: NORTHWIND },
  parameters: { controls: { include: ["item", "tone"] } },
  render: args => (
    <ConfirmItemDialog
      item={args.item}
      tone={args.tone}
      title={site => `Delete ${site.name}?`}
      description={site => `${site.domain} and its reports go with it.`}
      action="Delete site"
      confirm={{ text: site => site.domain }}
      onClose={() => args.onOpenChange?.(false)}
      onConfirm={async () => args.onConfirm()}
    />
  ),
  play: async () => {
    await expectOpen("alertdialog", "Delete Northwind?")
    await expectNoHeaderClose()
    await expect(screen.getByLabelText(`Type ${NORTHWIND.domain} to confirm`)).toHaveValue("")
  },
})
