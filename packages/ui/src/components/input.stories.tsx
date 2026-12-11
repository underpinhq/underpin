import { expect } from "storybook/test"
import preview from "../../.storybook/preview"
import { MailIcon } from "../lib/icons"
import { Input } from "./input"
import { Label } from "./label"

const meta = preview.meta({
  component: Input,
  args: { placeholder: "Acme", "aria-label": "Site name" },
  // A field fills its container, so each story gives it the width of a form column.
  decorators: [
    Story => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("textbox", { name: "Site name" })
    await userEvent.type(input, "Northwind")
    await expect(input).toHaveValue("Northwind")
  },
})

export const Filled = meta.story({ args: { defaultValue: "Northwind" } })

export const Sizes = meta.story({
  render: args => (
    <div className="flex flex-col gap-2">
      <Input {...args} size="sm" />
      <Input {...args} size="md" />
      <Input {...args} size="lg" />
    </div>
  ),
})

export const TextPrefix = meta.story({
  args: { prefix: "underpin.test/blog/", placeholder: "post-slug", "aria-label": "Slug" },
})

export const IconPrefix = meta.story({
  args: { prefix: <MailIcon />, placeholder: "you@acme.test", "aria-label": "Email" },
})

export const WithLabel = meta.story({
  render: args => (
    <div className="flex flex-col gap-2">
      <Label htmlFor="site-name" isRequired>
        Site name
      </Label>
      <Input {...args} id="site-name" aria-label={undefined} />
    </div>
  ),
})

/** No edge, for a field that sits inside a box of its own, such as a table cell. */
export const Borderless = meta.story({
  args: { defaultValue: "Northwind", bordered: false },
  globals: { backgrounds: { value: "surface" } },
})

/** Answers the pointer, for a field that opens something on a click. */
export const Interactive = meta.story({ args: { defaultValue: "Northwind", interactive: true } })

export const ReadOnly = meta.story({
  args: {
    defaultValue: "site_8c41f0a9",
    readOnly: true,
    "aria-label": "Site ID",
    className: "font-mono text-xs",
  },
})

/** Text and icon prefixes keep the value's inset at every size. */
export const PrefixSizes = meta.story({
  render: args => (
    <div className="flex flex-col gap-2">
      {(["sm", "md", "lg"] as const).map(size => (
        <Input key={size} {...args} size={size} prefix="https://" placeholder="acme.test" />
      ))}
      {(["sm", "md", "lg"] as const).map(size => (
        <Input key={size} {...args} size={size} prefix={<MailIcon />} placeholder="you@acme.test" />
      ))}
    </div>
  ),
})

export const Invalid = meta.story({ args: { defaultValue: "acme", "aria-invalid": true } })

export const Disabled = meta.story({
  args: { defaultValue: "Northwind", disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Site name" })).toBeDisabled()
  },
})
