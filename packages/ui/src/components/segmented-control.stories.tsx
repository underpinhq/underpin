import { expect, fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { ComputerIcon, MoonIcon, SunIcon } from "../lib/icons"
import { SegmentedControl, SegmentedControlItem } from "./segmented-control"

const meta = preview.meta({
  component: SegmentedControl<string>,
  subcomponents: { SegmentedControlItem },
  args: { defaultValue: "monthly", onValueChange: fn(), "aria-label": "Billing interval" },
  render: args => (
    <SegmentedControl {...args}>
      <SegmentedControlItem value="monthly">Monthly</SegmentedControlItem>
      <SegmentedControlItem value="yearly">Yearly</SegmentedControlItem>
      <SegmentedControlItem value="lifetime">Lifetime</SegmentedControlItem>
    </SegmentedControl>
  ),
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
          <SegmentedControlItem value="monthly">Monthly</SegmentedControlItem>
          <SegmentedControlItem value="yearly">Yearly</SegmentedControlItem>
          <SegmentedControlItem value="lifetime">Lifetime</SegmentedControlItem>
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
      <SegmentedControlItem value="light" aria-label="Light">
        <SunIcon />
      </SegmentedControlItem>
      <SegmentedControlItem value="dark" aria-label="Dark">
        <MoonIcon />
      </SegmentedControlItem>
      <SegmentedControlItem value="system" aria-label="System">
        <ComputerIcon />
      </SegmentedControlItem>
    </SegmentedControl>
  ),
})

export const DisabledOption = meta.story({
  render: args => (
    <SegmentedControl {...args}>
      <SegmentedControlItem value="monthly">Monthly</SegmentedControlItem>
      <SegmentedControlItem value="yearly">Yearly</SegmentedControlItem>
      <SegmentedControlItem value="lifetime" disabled>
        Lifetime
      </SegmentedControlItem>
    </SegmentedControl>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("radio", { name: "Lifetime" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
  },
})

export const Disabled = meta.story({ args: { disabled: true } })
