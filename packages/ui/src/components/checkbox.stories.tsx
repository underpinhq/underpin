import { useId } from "react"
import { expect, fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { cn } from "../lib/variants"
import { Checkbox } from "./checkbox"

const meta = preview.meta({
  component: Checkbox,
  args: { onCheckedChange: fn() },
  render: function Render(args) {
    const id = useId()

    return (
      <div className="flex items-center gap-2">
        <Checkbox {...args} aria-labelledby={id} />
        {/* The control dims itself and leaves its label alone, so a product dims the label. */}
        <span id={id} className={cn("text-sm text-ink", args.disabled && "opacity-50")}>
          Email me a weekly report
        </span>
      </div>
    )
  },
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const checkbox = canvas.getByRole("checkbox", { name: "Email me a weekly report" })
    await userEvent.click(checkbox)
    await expect(checkbox).toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenCalledOnce()
  },
})

export const Checked = meta.story({ args: { defaultChecked: true } })

/** The row that stands for several others, some of them checked. */
export const Indeterminate = meta.story({
  args: { indeterminate: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox")).toHaveAttribute("aria-checked", "mixed")
  },
})

export const Invalid = meta.story({ args: { "aria-invalid": true } })

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox")).toHaveAttribute("aria-disabled", "true")
  },
})

export const DisabledChecked = meta.story({ args: { disabled: true, defaultChecked: true } })
