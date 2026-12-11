import type { ComponentProps } from "react"
import { expect, fn, screen, waitFor } from "storybook/test"
import preview from "../../.storybook/preview"
import { Button } from "./button"
import { Input } from "./input"
import { Label } from "./label"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"

/**
 * Each story opens its popover with the page, so it shows without a click. The popup renders
 * in a portal: query it through `screen`.
 */
const meta = preview.meta({
  component: Popover,
  subcomponents: { PopoverTrigger, PopoverContent },
  args: { defaultOpen: true, onOpenChange: fn() },
  parameters: {
    // An open popover covers the docs page, so each story renders in its own frame there.
    docs: { story: { inline: false, iframeHeight: "320px" } },
  },
})

/** Waits for the popover named `name` to finish its entry animation, which starts transparent. */
async function expectOpen(name: string) {
  const popover = await screen.findByRole("dialog", { name })
  await waitFor(() => expect(popover).toBeVisible())
  return popover
}

function RenamePopover(args: ComponentProps<typeof Popover>) {
  return (
    <Popover {...args}>
      <PopoverTrigger render={<Button variant="secondary" />}>Rename</PopoverTrigger>
      <PopoverContent aria-label="Rename site">
        <form className="flex flex-col gap-3" onSubmit={event => event.preventDefault()}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="popover-site-name">Name</Label>
            <Input id="popover-site-name" defaultValue="Northwind" />
          </div>
          <Button type="submit" size="sm" className="self-end">
            Save
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}

export const Default = meta.story({
  render: args => <RenamePopover {...args} />,
  play: async () => {
    await expectOpen("Rename site")
  },
})

/** Escape closes it, and reports the change. */
export const Dismissed = meta.story({
  render: args => <RenamePopover {...args} />,
  play: async ({ args, userEvent }) => {
    await expectOpen("Rename site")
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Rename site" })).toBeNull())
    await expect(args.onOpenChange).toHaveBeenCalledWith(false, expect.anything())
  },
})

/** Aligned to the trigger’s end, under it. */
export const AlignEnd = meta.story({
  render: args => (
    <Popover {...args}>
      <PopoverTrigger render={<Button variant="secondary" />}>Filters</PopoverTrigger>
      <PopoverContent aria-label="Filters" align="end">
        <p className="text-copy text-ink-secondary">No filters yet. Add one from a column.</p>
      </PopoverContent>
    </Popover>
  ),
  play: async () => {
    await expectOpen("Filters")
  },
})

/** Opened to the trigger’s side. */
export const SideRight = meta.story({
  render: args => (
    <Popover {...args}>
      <PopoverTrigger render={<Button variant="secondary" />}>Details</PopoverTrigger>
      <PopoverContent aria-label="Details" side="right">
        <p className="text-copy text-ink-secondary">Northwind runs on the Pro plan.</p>
      </PopoverContent>
    </Popover>
  ),
  play: async () => {
    await expectOpen("Details")
  },
})
