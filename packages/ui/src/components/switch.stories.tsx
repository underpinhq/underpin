import { useId } from "react"
import { expect, fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { Switch } from "./switch"

const meta = preview.meta({
  component: Switch,
  args: { onCheckedChange: fn() },
  render: function Render(args) {
    const id = useId()

    return (
      <div className="flex items-center gap-2">
        <Switch {...args} aria-labelledby={id} />
        <span id={id} className="text-sm text-ink">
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
