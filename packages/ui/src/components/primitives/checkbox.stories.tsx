import { expect, fn } from "storybook/test"
import preview from "../../../.storybook/preview"
import { cn } from "../../lib/variants"
import { Checkbox } from "./checkbox"

const meta = preview.meta({
  component: Checkbox,
  args: { onCheckedChange: fn() },
  render: args => (
    <label className="flex cursor-pointer items-center gap-2 has-disabled:cursor-default pointer-coarse:min-h-9">
      <Checkbox {...args} />
      {/* The caller controls the label’s disabled styling. */}
      <span className={cn("text-sm text-ink", args.disabled && "opacity-50")}>
        Email me a weekly report
      </span>
    </label>
  ),
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const checkbox = canvas.getByRole("checkbox", { name: "Email me a weekly report" })
    await userEvent.click(checkbox)
    await expect(checkbox).toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByText("Email me a weekly report"))
    await expect(canvas.getByRole("checkbox")).not.toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenCalledTimes(2)
  },
})

export const Checked = meta.story({ args: { defaultChecked: true } })

export const Indeterminate = meta.story({
  args: { indeterminate: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox")).toHaveAttribute("aria-checked", "mixed")
  },
})

export const Invalid = meta.story({ args: { "aria-invalid": true } })

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("checkbox")).toHaveAttribute("aria-disabled", "true")
    await userEvent.click(canvas.getByText("Email me a weekly report"))
    await expect(args.onCheckedChange).not.toHaveBeenCalled()
  },
})

export const DisabledChecked = meta.story({ args: { disabled: true, defaultChecked: true } })
