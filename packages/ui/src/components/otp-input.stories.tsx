import { expect, fn } from "storybook/test"
import { withStoryWidth } from "../../.storybook/decorators"
import preview from "../../.storybook/preview"
import { OtpInput } from "./otp-input"

const meta = preview.meta({
  component: OtpInput,
  args: { "aria-label": "Verification code", onValueChange: fn(), onComplete: fn() },
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Verification code" })
    await userEvent.click(field)
    await userEvent.keyboard("482913")
    await expect(field).toHaveValue("482913")
    await expect(args.onComplete).toHaveBeenCalledWith("482913")
  },
})

/** Pasting strips spaces and dashes. */
export const Paste = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Verification code" })
    await userEvent.click(field)
    await userEvent.paste("482-913")
    await expect(field).toHaveValue("482913")
    await expect(args.onComplete).toHaveBeenCalledWith("482913")
  },
})

export const Filled = meta.story({ args: { defaultValue: "482913" } })

export const FullWidth = Filled.extend({
  args: { fullWidth: true },
  decorators: [withStoryWidth("w-96")],
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox").getBoundingClientRect()
    const slots = canvas.getAllByText(/^\d$/).map(digit => digit.getBoundingClientRect())
    await expect(slots[0]?.left).toBeCloseTo(field.left, 0)
    await expect(slots.at(-1)?.right).toBeCloseTo(field.right, 0)
    const widths = slots.map(slot => slot.width)
    await expect(Math.max(...widths)).toBeCloseTo(Math.min(...widths), 0)
  },
})

export const UnequalGroups = FullWidth.extend({
  args: { length: 7, groups: [2, 5], defaultValue: "4829137" },
})

export const Sizes = meta.story({
  render: args => (
    <div className="flex flex-col gap-3">
      <OtpInput {...args} size="sm" defaultValue="4829" />
      <OtpInput {...args} size="md" defaultValue="4829" />
      <OtpInput {...args} size="lg" defaultValue="4829" />
    </div>
  ),
})

export const Alphanumeric = meta.story({
  args: {
    length: 8,
    characters: "alphanumeric",
    groups: [4, 4],
    defaultValue: "K7QX2M",
    "aria-label": "Backup code",
  },
})

export const Short = meta.story({ args: { length: 4, defaultValue: "73" } })

export const Invalid = meta.story({ args: { defaultValue: "482913", "aria-invalid": true } })

/** Keep the code read-only during verification. */
export const Pending = meta.story({
  args: { defaultValue: "482913", isPending: true },
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Verification code" })
    await expect(field).toHaveAttribute("readonly")
    await expect(field).toHaveAttribute("aria-busy", "true")
  },
})

export const Disabled = meta.story({
  args: { defaultValue: "4829", disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Verification code" })).toBeDisabled()
  },
})
