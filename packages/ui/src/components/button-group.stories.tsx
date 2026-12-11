import { expect } from "storybook/test"
import { expectTooltip } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import { ChevronLeftIcon, ChevronRightIcon } from "../lib/icons"
import { Button } from "./button"
import { ButtonGroup } from "./button-group"
import { DisabledReason } from "./disabled-reason"

const meta = preview.meta({
  component: ButtonGroup,
  args: { "aria-label": "Period" },
})

export const Default = meta.story({
  render: args => (
    <ButtonGroup {...args}>
      <Button variant="secondary">Day</Button>
      <Button variant="secondary">Week</Button>
      <Button variant="secondary">Month</Button>
    </ButtonGroup>
  ),
})

/** A label with arrow buttons after it, as a range picker draws its steps. */
export const WithIconButtons = meta.story({
  render: args => (
    <ButtonGroup {...args}>
      <Button variant="secondary" className="tabular-nums">
        March 2026
      </Button>
      <Button
        variant="secondary"
        prefix={<ChevronLeftIcon className="rtl:rotate-180" />}
        aria-label="Earlier period"
      />
      <Button
        variant="secondary"
        prefix={<ChevronRightIcon className="rtl:rotate-180" />}
        aria-label="Later period"
      />
    </ButtonGroup>
  ),
})

/** A disabled member keeps its edge, so the group stays one shape. */
export const DisabledMember = meta.story({
  render: args => (
    <ButtonGroup {...args}>
      <Button variant="secondary">Day</Button>
      <Button variant="secondary">Week</Button>
      <Button variant="secondary" disabled>
        Month
      </Button>
    </ButtonGroup>
  ),
})

/**
 * A last member under `DisabledReason`, which renders a hidden reason beside the button. The
 * group finds its ends among the buttons, so the last one still rounds its right corners.
 */
export const WithDisabledReason = meta.story({
  render: args => (
    <ButtonGroup {...args}>
      <Button variant="secondary">Day</Button>
      <Button variant="secondary">Week</Button>
      <DisabledReason reason="Monthly reports start on the Pro plan.">
        <Button variant="secondary">Month</Button>
      </DisabledReason>
    </ButtonGroup>
  ),
  play: async ({ canvas, userEvent }) => {
    const month = canvas.getByRole("button", { name: "Month" })
    await userEvent.hover(month)
    await expectTooltip("Monthly reports start on the Pro plan.")
    await expect(getComputedStyle(month).borderTopRightRadius).not.toBe("0px")
  },
})

export const RightToLeft = meta.story({
  args: { dir: "rtl" },
  render: args => (
    <ButtonGroup {...args}>
      <Button variant="secondary">Day</Button>
      <Button variant="secondary" disabled>
        Week
      </Button>
      <Button variant="secondary">Month</Button>
    </ButtonGroup>
  ),
  play: async ({ canvas }) => {
    const first = getComputedStyle(canvas.getByRole("button", { name: "Day" }))
    const middle = getComputedStyle(canvas.getByRole("button", { name: "Week" }))
    const last = getComputedStyle(canvas.getByRole("button", { name: "Month" }))
    await expect(first.borderTopRightRadius).toBe("8px")
    await expect(first.borderTopLeftRadius).toBe("0px")
    await expect(middle.borderRightWidth).toBe("0px")
    await expect(last.borderTopLeftRadius).toBe("8px")
    await expect(last.borderLeftWidth).toBe("1px")
    await expect(last.borderRightWidth).toBe("0px")
  },
})
