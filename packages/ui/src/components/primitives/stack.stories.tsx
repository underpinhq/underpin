import preview from "../../../.storybook/preview"
import { Badge } from "./badge"
import { Stack } from "./stack"

const ITEMS = ["Acme", "Northwind", "Globex", "Initech", "Umbrella", "Hooli"]

const meta = preview.meta({
  component: Stack,
  args: {
    children: ITEMS.map(item => (
      <Badge key={item} variant="soft">
        {item}
      </Badge>
    )),
  },
})

export const Default = meta.story()

export const Column = meta.story({ args: { direction: "column" } })

export const Sizes = meta.story({
  render: args => (
    <div className="flex flex-col gap-6">
      <Stack {...args} size="xs" />
      <Stack {...args} size="sm" />
      <Stack {...args} size="md" />
      <Stack {...args} size="lg" />
    </div>
  ),
})

export const NoWrap = meta.story({
  // Make the scroll region focusable for keyboard users.
  args: {
    wrap: false,
    className: "w-56 overflow-x-auto",
    role: "region",
    "aria-label": "Tags",
    tabIndex: 0,
  },
})
