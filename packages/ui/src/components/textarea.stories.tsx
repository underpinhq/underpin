import { expect } from "storybook/test"
import preview from "../../.storybook/preview"
import { Textarea } from "./textarea"

const NOTE =
  "Traffic from the newsletter doubled after the March issue. Keep the link in the footer and check the referrers again next week."

const meta = preview.meta({
  component: Textarea,
  args: { placeholder: "Add a note", "aria-label": "Note", rows: 3 },
  // A field fills its container, so each story gives it the width of a form column.
  decorators: [
    Story => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Note" })
    await userEvent.type(field, "Check referrers")
    await expect(field).toHaveValue("Check referrers")
  },
})

export const Filled = meta.story({ args: { defaultValue: NOTE } })

/** Grows with its text up to 320px, then scrolls. */
export const LongText = meta.story({
  args: { defaultValue: Array.from({ length: 8 }, () => NOTE).join("\n\n") },
})

export const Sizes = meta.story({
  args: { rows: 1 },
  render: args => (
    <div className="flex flex-col gap-2">
      <Textarea {...args} size="sm" />
      <Textarea {...args} size="md" />
      <Textarea {...args} size="lg" />
    </div>
  ),
})

export const Invalid = meta.story({ args: { defaultValue: "TODO", "aria-invalid": true } })

export const Disabled = meta.story({
  args: { defaultValue: NOTE, disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Note" })).toBeDisabled()
  },
})
