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
  args: { prefix: "underpin.dev/blog/", placeholder: "post-slug", "aria-label": "Slug" },
})

export const IconPrefix = meta.story({
  args: { prefix: <MailIcon />, placeholder: "you@acme.com", "aria-label": "Email" },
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

export const Invalid = meta.story({ args: { defaultValue: "acme", "aria-invalid": true } })

export const Disabled = meta.story({
  args: { defaultValue: "Northwind", disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Site name" })).toBeDisabled()
  },
})
