import { expect, fn, waitFor } from "storybook/test"
import preview from "../../.storybook/preview"
import { cn } from "../lib/variants"
import { Switch } from "./switch"

const meta = preview.meta({
  component: Switch,
  args: { onCheckedChange: fn() },
  render: args => (
    <label className="flex cursor-pointer items-center gap-2 has-disabled:cursor-default pointer-coarse:min-h-9">
      <Switch {...args} />
      {/* The control dims itself and leaves its label alone, so a product dims the label. */}
      <span className={cn("text-sm text-ink", args.disabled && "opacity-50")}>
        Public dashboard
      </span>
    </label>
  ),
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const toggle = canvas.getByRole("switch", { name: "Public dashboard" })
    await userEvent.click(toggle)
    await expect(toggle).toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByText("Public dashboard"))
    await expect(canvas.getByRole("switch")).not.toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenCalledTimes(2)
  },
})

export const Checked = meta.story({ args: { defaultChecked: true } })

export const Invalid = meta.story({ args: { "aria-invalid": true } })

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("switch")).toHaveAttribute("aria-disabled", "true")
    await userEvent.click(canvas.getByText("Public dashboard"))
    await expect(args.onCheckedChange).not.toHaveBeenCalled()
  },
})

export const DisabledChecked = meta.story({ args: { disabled: true, defaultChecked: true } })

/** The thumb travels from right to left in a right-to-left layout. */
export const RightToLeft = meta.story({
  args: { defaultChecked: true },
  decorators: [
    Story => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas, userEvent }) => {
    const control = canvas.getByRole("switch")
    const thumb = control.firstElementChild
    function inset() {
      if (!thumb) throw new Error("Missing thumb")
      return thumb.getBoundingClientRect().left - control.getBoundingClientRect().left
    }
    await expect(inset()).toBeCloseTo(2)
    await userEvent.click(control)
    await waitFor(() => expect(inset()).toBeCloseTo(18))
  },
})
