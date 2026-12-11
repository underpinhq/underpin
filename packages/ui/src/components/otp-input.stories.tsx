import { expect, fn } from "storybook/test"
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

/** A pasted code drops its spaces and dashes. */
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

export const Sizes = meta.story({
  render: args => (
    <div className="flex flex-col gap-3">
      <OtpInput {...args} size="sm" defaultValue="4829" />
      <OtpInput {...args} size="md" defaultValue="4829" />
      <OtpInput {...args} size="lg" defaultValue="4829" />
    </div>
  ),
})

/** A backup code: letters and digits, in groups of four. */
export const Alphanumeric = meta.story({
  args: {
    length: 8,
    characters: "alphanumeric",
    groups: [4, 4],
    defaultValue: "K7QX2M",
    "aria-label": "Backup code",
  },
})

/** One run with no separator. */
export const Short = meta.story({ args: { length: 4, defaultValue: "73" } })

export const Invalid = meta.story({ args: { defaultValue: "482913", "aria-invalid": true } })

/** Held read-only in muted ink while the code is checked. */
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
