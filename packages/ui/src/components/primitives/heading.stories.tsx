import preview from "../../../.storybook/preview"
import { H5, H6, Heading } from "./heading"

const meta = preview.meta({
  component: Heading,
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
      <Heading {...args} size="h5" />
      <Heading {...args} size="h6" />
    </div>
  ),
})

/** Choose the heading level for the document outline and set its visual size separately. */
export const DifferentElement = meta.story({ args: { size: "h1", as: "h2" } })

export const LongTitle = meta.story({
  args: {
    size: "h2",
    className: "max-w-md",
    children: "Where this month’s visitors came from, and which pages they read",
  },
})

/** For new headings, use `Heading` with `size="h5"` or `size="h6"`. */
export const DeprecatedAliases = meta.story({
  render: args => (
    <div className="flex flex-col gap-3">
      <H5 {...args} />
      <H6 {...args} />
      <H5 {...args} as="h2" size="h4" />
    </div>
  ),
})
