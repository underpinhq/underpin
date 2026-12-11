import preview from "../../.storybook/preview"
import { H5, H6, Heading } from "./heading"

const meta = preview.meta({
  component: Heading,
  subcomponents: { H5, H6 },
  args: { children: "Visitors this month" },
})

export const Default = meta.story()

export const Sizes = meta.story({
  render: args => (
    <div className="flex flex-col gap-3">
      <Heading {...args} size="h1" />
      <Heading {...args} size="h2" />
      <Heading {...args} size="h3" />
      <Heading {...args} size="h4" />
      <H5 {...args} />
      <H6 {...args} />
    </div>
  ),
})

/** The look of one level on the element of another, so the outline stays intact. */
export const DifferentElement = meta.story({ args: { size: "h1", as: "h2" } })

/** The large sizes balance their lines, so the last one is never a lone word. */
export const LongTitle = meta.story({
  args: {
    size: "h2",
    className: "max-w-md",
    children: "Where this month’s visitors came from, and which pages they read",
  },
})
