import { expect } from "storybook/test"
import { expectTooltip } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { ChevronLeftIcon, ChevronRightIcon } from "../../lib/icons"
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

export const WithIconButtons = meta.story({
  render: args => (
    <ButtonGroup {...args}>
      <Button variant="secondary" className="tabular-nums">
        March 2026
      </Button>
      <Button variant="secondary" prefix={<ChevronLeftIcon />} aria-label="Earlier period" />
      <Button variant="secondary" prefix={<ChevronRightIcon />} aria-label="Later period" />
    </ButtonGroup>
  ),
})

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

/** The hidden reason leaves the last button’s outer corners rounded. */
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
