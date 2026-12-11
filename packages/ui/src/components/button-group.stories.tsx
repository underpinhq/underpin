import preview from "../../.storybook/preview"
import { ChevronLeftIcon, ChevronRightIcon } from "../lib/icons"
import { Button } from "./button"
import { ButtonGroup } from "./button-group"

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
      <Button variant="secondary" prefix={<ChevronLeftIcon />} aria-label="Earlier period" />
      <Button variant="secondary" prefix={<ChevronRightIcon />} aria-label="Later period" />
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
