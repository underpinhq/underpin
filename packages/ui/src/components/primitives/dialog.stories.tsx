import { expect, fn, screen, waitFor } from "storybook/test"
import { NORTHWIND } from "../../../.storybook/fixtures"
import { enterText, expectOpen } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { SidebarIcon } from "../../lib/icons"
import { Button } from "./button"
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
  FormDialogBody,
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTrigger,
  SideDrawer,
} from "./dialog"
import { Input } from "./input"
import { Label } from "./label"

const meta = preview.meta({
  component: Dialog,
  subcomponents: {
    DialogContent,
    DialogHeader,
    DialogBody,
    DialogFooter,
    DialogClose,
    FormDialogBody,
    SideDrawer,
  },
  args: { defaultOpen: true, onOpenChange: fn() },
  parameters: {
    // Isolate open dialogs so they cannot cover other stories.
    docs: { story: { inline: false, iframeHeight: "480px" } },
  },
})

function SiteFields() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="dialog-site-name">Name</Label>
        <Input id="dialog-site-name" defaultValue={NORTHWIND.name} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="dialog-site-domain">Domain</Label>
        <Input id="dialog-site-domain" defaultValue={NORTHWIND.domain} />
      </div>
    </div>
  )
}

export const Default = meta.story({
  render: args => (
    <Dialog {...args}>
      <DialogTrigger render={<Button variant="secondary" />}>Edit site</DialogTrigger>
      <DialogContent>
        <DialogBody>
          <DialogHeader title="Edit site" description="Changes apply to every report." />
          <SiteFields />
        </DialogBody>
        <DialogFooter>
          <DialogClose>Cancel</DialogClose>
          <Button>Save changes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async () => {
    await expectOpen("dialog", "Edit site")
  },
})

export const Form = meta.type<{ args: { onSave: (name: string) => void } }>().story({
  args: { onSave: fn() },
  render: ({ onSave, ...args }) => (
    <Dialog {...args}>
      <DialogTrigger render={<Button />}>New API key…</DialogTrigger>
      <DialogContent>
        <form
          className="contents"
          onSubmit={event => {
            event.preventDefault()
            const name = new FormData(event.currentTarget).get("name")
            if (typeof name === "string") onSave(name)
          }}
        >
          <FormDialogBody title="New API key" submit={<Button type="submit">Create key</Button>}>
            <div className="flex flex-col gap-2">
              <Label htmlFor="key-name">Name</Label>
              <Input id="key-name" name="name" required />
            </div>
          </FormDialogBody>
        </form>
      </DialogContent>
    </Dialog>
  ),
  play: async ({ args, userEvent }) => {
    await expectOpen("dialog", "New API key")
    const field = screen.getByRole("textbox", { name: "Name" })
    await userEvent.click(screen.getByRole("button", { name: "Create key" }))
    await expect(field).toHaveFocus()
    await expect(args.onSave).not.toHaveBeenCalled()
    await enterText(userEvent, field, "Reporting")
    await userEvent.keyboard("{Enter}")
    await expect(args.onSave).toHaveBeenCalledWith("Reporting")
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await expect(args.onSave).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole("button", { name: "New API key…" }))
    await expectOpen("dialog", "New API key")
  },
})

export const PhoneForm = Form.extend({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})

/** Use a bordered header when content scrolls beneath it. */
export const BorderedHeader = meta.story({
  render: args => (
    <Dialog {...args}>
      <DialogTrigger render={<Button variant="secondary" />}>Show changes</DialogTrigger>
      <DialogContent size="lg">
        <DialogHeader bordered title="What changed" description="The last 12 releases." />
        <DialogBody className="flex flex-col gap-3">
          {Array.from({ length: 12 }, (_, index) => (
            <p key={index} className="text-copy text-ink-secondary">
              Release {12 - index}: faster reports, a clearer date picker and fixes to exports.
            </p>
          ))}
        </DialogBody>
        <DialogFooter>
          <DialogClose>Close</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async () => {
    await expectOpen("dialog", "What changed")
  },
})

export const Confirmation = meta.story({
  render: args => (
    <Dialog {...args}>
      <DialogTrigger render={<Button variant="secondary" tone="danger" />}>
        Delete site
      </DialogTrigger>
      <DialogContent size="sm" hideClose>
        <DialogBody>
          <DialogHeader
            title="Delete Northwind?"
            description="Its reports and settings go with it. This cannot be undone."
          />
        </DialogBody>
        <DialogFooter>
          <DialogClose>Cancel</DialogClose>
          <Button tone="danger">Delete site</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async () => {
    await expectOpen("dialog", "Delete Northwind?")
    await expect(screen.queryByRole("button", { name: "Close" })).toBeNull()
  },
})

/** The sheet attaches to the right edge at `sm` and above. */
export const SidePanel = meta.story({
  render: args => (
    <Sheet {...args}>
      <SheetTrigger render={<Button variant="secondary" />}>Open details</SheetTrigger>
      <SheetContent>
        <SheetHeader title={NORTHWIND.name} description={NORTHWIND.domain} />
        <SheetBody>
          <SiteFields />
        </SheetBody>
        <SheetFooter>
          <SheetClose size="sm">Close</SheetClose>
          <Button size="sm">Save changes</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  ),
  play: async () => {
    await expectOpen("dialog", "Northwind")
  },
})

/** Below `sm`, dialogs open as bottom sheets. */
export const Phone = Default.extend({
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async () => {
    await expectOpen("dialog", "Edit site")
    const cancel = screen.getByRole("button", { name: "Cancel" })
    // WebKit can shrink a pressed button to its label in a wrapping column.
    await expect(cancel.parentElement).toHaveStyle({ flexWrap: "nowrap" })
  },
})

export const PhoneActionRow = Phone.extend({
  render: args => (
    <Dialog {...args}>
      <DialogContent>
        <DialogBody>
          <DialogHeader title="Export report" />
        </DialogBody>
        <DialogFooter className="flex-row flex-wrap">
          <DialogClose>Cancel</DialogClose>
          <Button variant="secondary">Copy link</Button>
          <Button>Download report</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async () => {
    await expectOpen("dialog", "Export report")
    const cancel = screen.getByRole("button", { name: "Cancel" })
    const copy = screen.getByRole("button", { name: "Copy link" })
    const download = screen.getByRole("button", { name: "Download report" })
    await expect(copy.offsetTop).toBe(cancel.offsetTop)
    await expect(download.offsetTop).toBeGreaterThan(copy.offsetTop)
  },
})

export const Centered = meta.story({
  render: args => (
    <Dialog {...args}>
      <DialogTrigger render={<Button variant="secondary" />}>Invite</DialogTrigger>
      <DialogContent size="sm" fixed={false}>
        <DialogBody>
          <DialogHeader title="Invite a teammate" description="They get an email with a link." />
          <div className="flex flex-col gap-2">
            <Label htmlFor="dialog-invite-email">Email</Label>
            <Input id="dialog-invite-email" type="email" placeholder={`ada@${NORTHWIND.domain}`} />
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose>Cancel</DialogClose>
          <Button>Send invite</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async () => {
    await expectOpen("dialog", "Invite a teammate")
  },
})

/** Each nested dialog opens slightly lower to keep its parent visible. */
export const Nested = meta.story({
  render: args => (
    <Dialog {...args}>
      <DialogTrigger render={<Button variant="secondary" />}>Edit site</DialogTrigger>
      <DialogContent>
        <DialogBody>
          <DialogHeader title="Edit site" description="Changes apply to every report." />
          <SiteFields />
        </DialogBody>
        <DialogFooter>
          <Dialog defaultOpen>
            <DialogTrigger render={<Button variant="secondary" tone="danger" />}>
              Delete site
            </DialogTrigger>
            <DialogContent size="sm" hideClose>
              <DialogBody>
                <DialogHeader
                  title="Delete Northwind?"
                  description="Its reports and settings go with it."
                />
              </DialogBody>
              <DialogFooter>
                <DialogClose>Cancel</DialogClose>
                <Button tone="danger">Delete site</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button>Save changes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async () => {
    const nested = await expectOpen("dialog", "Delete Northwind?")
    await expect(nested).toHaveAttribute("data-nested")
  },
})

export const NavigationDrawer = meta.story({
  render: args => (
    <SideDrawer
      {...args}
      trigger={<Button variant="ghost" prefix={<SidebarIcon />} aria-label="Open navigation" />}
    >
      <nav aria-label="Main" className="flex flex-col gap-1 p-4">
        {["Sites", "Reports", "Goals", "Settings"].map(page => (
          <a key={page} href={`#${page.toLowerCase()}`} className="rounded-md px-2 py-1.5 text-sm">
            {page}
          </a>
        ))}
      </nav>
    </SideDrawer>
  ),
  play: async () => {
    const navigation = await screen.findByRole("navigation", { name: "Main" })
    await waitFor(() => expect(navigation).toBeVisible())
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
})
