import preview from "../../.storybook/preview"
import { FileIcon, PlusIcon } from "../lib/icons"
import { Button } from "./button"
import { Card } from "./card"
import { EmptyState } from "./empty-state"

const meta = preview.meta({
  component: EmptyState,
  args: {
    icon: <FileIcon />,
    title: "No reports yet",
    description: "Reports you save from the dashboard show up here.",
  },
  // A block state fills a card, so each story sits in one.
  decorators: [
    Story => (
      <Card className="w-120 max-w-[calc(100vw-2rem)]">
        <Story />
      </Card>
    ),
  ],
})

export const Default = meta.story({})

export const WithAction = meta.story({
  args: {
    action: (
      <Button size="sm" prefix={<PlusIcon />}>
        New report
      </Button>
    ),
  },
})

/** `sm` is the block at the scale of a short list. */
export const Sizes = meta.story({
  render: args => (
    <div className="flex flex-col divide-y">
      <EmptyState {...args} size="md" />
      <EmptyState {...args} size="sm" />
    </div>
  ),
})

/** One muted line inside a form section. */
export const Inline = meta.story({
  args: { variant: "inline", icon: undefined, title: "No API keys yet.", description: undefined },
  decorators: [
    Story => (
      <div className="px-5">
        <Story />
      </div>
    ),
  ],
})

/** The inline line with an action under it. */
export const InlineWithAction = Inline.extend({
  args: {
    action: (
      <Button size="sm" variant="secondary" prefix={<PlusIcon />}>
        New API key
      </Button>
    ),
  },
})

export const TitleOnly = meta.story({ args: { icon: undefined, description: undefined } })
