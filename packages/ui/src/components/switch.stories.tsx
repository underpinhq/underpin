import { useId } from "react"
import { expect, fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { cn } from "../lib/variants"
import { Switch } from "./switch"

const meta = preview.meta({
  component: Switch,
  args: { onCheckedChange: fn() },
  render: function Render(args) {
    const id = useId()

    return (
      <div className="flex items-center gap-2">
        <Switch {...args} aria-labelledby={id} />
        {/* The control dims itself and leaves its label alone, so a product dims the label. */}
        <span id={id} className={cn("text-sm text-ink", args.disabled && "opacity-50")}>
          Public dashboard
        </span>
      </div>
    )
  },
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const toggle = canvas.getByRole("switch", { name: "Public dashboard" })
    await userEvent.click(toggle)
    await expect(toggle).toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenCalledOnce()
  },
})

export const Checked = meta.story({ args: { defaultChecked: true } })

export const Invalid = meta.story({ args: { "aria-invalid": true } })

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("switch")).toHaveAttribute("aria-disabled", "true")
  },
})

export const DisabledChecked = meta.story({ args: { disabled: true, defaultChecked: true } })
