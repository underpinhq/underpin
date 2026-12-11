import { expectTooltip, withTooltips } from "../../.storybook/decorators"
import preview from "../../.storybook/preview"
import { ZonedTime } from "./zoned-time"

/**
 * The preview fixes the clock at noon UTC on 3 March 2026. The hover lists the instant on UTC,
 * on `timeZone`, and on the reader's own clock, which follows the machine running the story.
 */
const meta = preview.meta({
  component: ZonedTime,
  args: { date: "2026-03-03T08:11:49Z", timeZone: "America/New_York", locale: "en-US" },
  decorators: [withTooltips],
  render: args => (
    <span className="text-sm text-ink-secondary">
      <ZonedTime {...args} />
    </span>
  ),
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByText("4 hours ago"))
    await expectTooltip("3 hours, 48 minutes, 11 seconds ago")
  },
})

/** A 24-hour clock in every stamp. */
export const TwentyFourHour = meta.story({
  args: { hourCycle: "h23" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByText("4 hours ago"))
    await expectTooltip("08:11:49")
  },
})
