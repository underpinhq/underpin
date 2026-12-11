import { expect, fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { ComputerIcon, MoonIcon, SunIcon } from "../lib/icons"
import { SegmentedControl, SegmentedControlItem } from "./segmented-control"

const INTERVALS = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "lifetime", label: "Lifetime" },
]

const THEMES = [
  { value: "light", label: "Light", icon: <SunIcon /> },
  { value: "dark", label: "Dark", icon: <MoonIcon /> },
  { value: "system", label: "System", icon: <ComputerIcon /> },
]

/** The billing intervals as options, with `disabled` set on the one named. */
function renderIntervals(disabled?: string) {
  return INTERVALS.map(({ value, label }) => (
    <SegmentedControlItem key={value} value={value} disabled={value === disabled}>
      {label}
    </SegmentedControlItem>
  ))
}

const meta = preview.meta({
  component: SegmentedControl<string>,
  subcomponents: { SegmentedControlItem },
  args: { defaultValue: "monthly", onValueChange: fn(), "aria-label": "Billing interval" },
  render: args => <SegmentedControl {...args}>{renderIntervals()}</SegmentedControl>,
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const yearly = canvas.getByRole("radio", { name: "Yearly" })
    await userEvent.click(yearly)
    await expect(yearly).toBeChecked()
    await expect(args.onValueChange).toHaveBeenCalledWith("yearly", expect.anything())
  },
})

/** No track and no edge, for a view switcher inside a card. */
export const Plain = meta.story({ args: { variant: "plain" } })

export const Sizes = meta.story({
  render: args => (
    <div className="flex flex-col items-start gap-3">
      {(["md", "sm", "xs"] as const).map(size => (
        <SegmentedControl key={size} {...args} size={size}>
          {renderIntervals()}
        </SegmentedControl>
      ))}
    </div>
  ),
})

/** Options named by `aria-label` alone are drawn as squares. */
export const IconOnly = meta.story({
  args: { defaultValue: "system", "aria-label": "Theme" },
  render: args => (
    <SegmentedControl {...args}>
      {THEMES.map(({ value, label, icon }) => (
        <SegmentedControlItem key={value} value={value} aria-label={label}>
          {icon}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  ),
})

export const DisabledOption = meta.story({
  render: args => <SegmentedControl {...args}>{renderIntervals("lifetime")}</SegmentedControl>,
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Lifetime" }))
    await expect(args.onValueChange).not.toHaveBeenCalled()
  },
})

export const Disabled = meta.story({ args: { disabled: true } })
