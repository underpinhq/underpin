import { expect, fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { ArrowUpRightIcon, ChevronRightIcon } from "../lib/icons"
import { InlineAction } from "./inline-action"

const meta = preview.meta({
  component: InlineAction,
  args: { onClick: fn() },
  render: args => (
    <div className="flex items-center justify-between gap-6 text-xs text-ink-muted">
      <span>Updated 3 minutes ago</span>
      <InlineAction {...args} />
    </div>
  ),
})

export const Default = meta.story({
  args: {
    children: (
      <>
        View all pages
        <ChevronRightIcon className="size-3.5" />
      </>
    ),
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View all pages" }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
})

/** Rendered as a link to the page a panel summarises. */
export const AsLink = meta.story({
  args: {
    render: props => <a {...props} href="#reports" />,
    children: (
      <>
        Open report
        <ArrowUpRightIcon className="size-3.5" />
      </>
    ),
  },
})

/** Grows into a 40px target on a touch screen, without changing the strip's height. */
export const TouchTarget = Default.extend({ args: { touchTarget: true } })
