import { useState } from "react"
import { expect, fn, type MockInstance, screen, spyOn, waitFor } from "storybook/test"
import { withTooltips } from "../../.storybook/decorators"
import preview from "../../.storybook/preview"
import { Button } from "./button"
import { CopySecret, type CopySecretProps } from "./copy-secret"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from "./dialog"
import { Input } from "./input"
import { Label } from "./label"

/** The clipboard's `writeText`, replaced before each story, as in `CopyButton`'s. */
let writeText: MockInstance<Clipboard["writeText"]>

/**
 * A dialog's body and footer, so each story opens it inside a dialog. The popup renders in a
 * portal: query it through `screen`.
 */
const meta = preview.meta({
  component: CopySecret,
  args: {
    title: "Your new API key",
    description: "Copy it now. You will not see it again.",
    label: "API key",
    value: "uk_live_8c41f0a9d2e74b6f",
    onCopied: fn(),
  },
  decorators: [withTooltips],
  beforeEach() {
    writeText = spyOn(navigator.clipboard, "writeText").mockResolvedValue()
    return () => writeText.mockRestore()
  },
})

/** Waits for the dialog named `name` to finish its entry animation, which starts transparent. */
async function expectOpen(name: string) {
  const dialog = await screen.findByRole("dialog", { name })
  await waitFor(() => expect(dialog).toBeVisible())
}

function renderInDialog(args: CopySecretProps) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="secondary" />}>Show key</DialogTrigger>
      <DialogContent>
        <CopySecret {...args} />
      </DialogContent>
    </Dialog>
  )
}

export const Default = meta.story({
  render: renderInDialog,
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show key" }))
    await expectOpen("Your new API key")
    await userEvent.click(screen.getByRole("button", { name: "Copy to clipboard" }))
    await expect(args.onCopied).toHaveBeenCalledOnce()
  },
})

/** What the reader needs beside the secret, under the field. */
export const WithDetails = meta.story({
  args: {
    children: (
      <p className="text-copy text-ink-secondary">
        Send it in the <code className="font-mono text-xs">Authorization</code> header to
        api.acme.test.
      </p>
    ),
  },
  render: renderInDialog,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show key" }))
    await expectOpen("Your new API key")
  },
})

function CreateKeyDialog(props: Omit<CopySecretProps, "replacing">) {
  const [created, setCreated] = useState(false)

  return (
    <Dialog onOpenChange={open => !open && setCreated(false)}>
      <DialogTrigger render={<Button />}>New API key</DialogTrigger>
      <DialogContent>
        {created ? (
          <CopySecret {...props} replacing />
        ) : (
          <>
            <DialogBody>
              <DialogHeader title="New API key" />
              <div className="flex flex-col gap-2">
                <Label htmlFor="copy-secret-key-name">Name</Label>
                <Input id="copy-secret-key-name" defaultValue="Production" />
              </div>
            </DialogBody>
            <DialogFooter>
              <Button onClick={() => setCreated(true)}>Create key</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** The secret replaces a form inside a dialog that is already open, and fades in. */
export const Replacing = meta.story({
  render: args => <CreateKeyDialog {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "New API key" }))
    await expectOpen("New API key")
    await userEvent.click(screen.getByRole("button", { name: "Create key" }))
    await expectOpen("Your new API key")
    await expect(screen.getByRole("textbox", { name: "API key" })).toHaveValue(
      "uk_live_8c41f0a9d2e74b6f",
    )
  },
})
