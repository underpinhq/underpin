import { expect, fn } from "storybook/test"
import { expectTooltip } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import { Badge } from "./badge"
import { Radio, RadioCard, RadioGroup } from "./radio-group"

const FREQUENCIES = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
]

const meta = preview.meta({
  component: RadioGroup,
  subcomponents: { Radio, RadioCard },
  args: { defaultValue: "daily", onValueChange: fn(), "aria-label": "Report frequency" },
  render: args => (
    <RadioGroup {...args}>
      {FREQUENCIES.map(({ value, label }) => (
        <label
          key={value}
          className="flex cursor-pointer items-center gap-2 text-sm text-ink has-disabled:cursor-default pointer-coarse:min-h-9"
        >
          <Radio value={value} aria-invalid={args["aria-invalid"]} />
          {label}
        </label>
      ))}
    </RadioGroup>
  ),
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const weekly = canvas.getByRole("radio", { name: "Weekly" })
    await userEvent.click(canvas.getByText("Weekly"))
    await expect(weekly).toBeChecked()
    await expect(args.onValueChange).toHaveBeenCalledOnce()
    await expect(args.onValueChange).toHaveBeenCalledWith("weekly", expect.anything())
  },
})

export const Invalid = meta.story({ args: { "aria-invalid": true } })

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByText("Weekly"))
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await expect(canvas.getByRole("radio", { name: "Daily" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
  },
})

function PlanCards() {
  return (
    <>
      <RadioCard
        value="cookieless"
        label="Cookieless"
        badge={<Badge size="sm">Default</Badge>}
        description="Counts visits without storing anything on the visitor's device."
      />
      <RadioCard
        value="cookies"
        label="With cookies"
        description="Tells new visitors from returning ones. Needs a consent banner."
      />
      <RadioCard
        value="server"
        label="Server-side"
        description="Sends events from your backend."
        disabledReason="Available on the Team plan."
      />
    </>
  )
}

/** Each choice as a card with what it means. A card that cannot be picked says why. */
export const Cards = meta.story({
  args: { defaultValue: "cookieless", "aria-label": "Tracking" },
  render: args => (
    <RadioGroup {...args} className="w-96">
      <PlanCards />
    </RadioGroup>
  ),
  play: async ({ canvas, userEvent }) => {
    const server = canvas.getByRole("radio", { name: "Server-side" })
    await userEvent.click(server)
    await expect(server).not.toBeChecked()
    await expectTooltip("Available on the Team plan.")
  },
})
