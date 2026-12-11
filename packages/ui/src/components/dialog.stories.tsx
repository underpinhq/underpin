import { expect, fn, screen, waitFor } from "storybook/test"
import { NORTHWIND } from "../../.storybook/fixtures"
import { expectOpen } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import { SidebarIcon } from "../lib/icons"
import { Button } from "./button"
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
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

/**
 * A dialog renders in a portal and opens from its trigger, so each story shows the trigger and
 * its `play` opens it. The popup is outside the story's root: query it through `screen`.
 */
const meta = preview.meta({
  component: Dialog,
  subcomponents: {
    DialogContent,
    DialogHeader,
    DialogBody,
    DialogFooter,
    DialogClose,
    SideDrawer,
  },
  args: { onOpenChange: fn() },
  parameters: {
    // A story that opens with the page covers the docs page, so each renders in its own frame.
    docs: { story: { inline: false, iframeHeight: "480px" } },
  },
})

function SiteFields() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="dialog-site-name">Name</Label>
        <Input id="dialog-site-name" defaultValue="Northwind" />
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
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit site" }))
    await expectOpen("dialog", "Edit site")
    await expect(args.onOpenChange).toHaveBeenCalledWith(true, expect.anything())
  },
})

/** A header with its own band, for a body that scrolls under it. */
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
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show changes" }))
    await expectOpen("dialog", "What changed")
  },
})

/** No X: a dialog only its own actions close, such as a confirmation. */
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
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete site" }))
    await expectOpen("dialog", "Delete Northwind?")
    await expect(screen.queryByRole("button", { name: "Close" })).toBeNull()
  },
})

/** The side panel (`Sheet`): the same root, pinned to the right edge from `sm` up. */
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
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open details" }))
    await expectOpen("dialog", "Northwind")
  },
})

/** Under `sm` a dialog opens as a bottom sheet. */
export const Phone = Default.extend({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})

/**
 * Open from the start, through `defaultOpen`, and centred in the viewport rather than pinned
 * near its top (`fixed={false}`), for a short dialog whose height never changes.
 */
export const Centered = meta.story({
  args: { defaultOpen: true },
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

/** A dialog opened from inside another sits a little lower, so the stack shows as a stack. */
export const Nested = meta.story({
  args: { defaultOpen: true },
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

/** The phone’s navigation drawer, sliding in from the left edge over a scrim. */
export const NavigationDrawer = meta.story({
  args: { defaultOpen: true },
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
