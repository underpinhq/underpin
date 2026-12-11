import { expect } from "storybook/test"
import { expectTooltip, withTooltips } from "../../.storybook/decorators"
import preview from "../../.storybook/preview"
import { RelativeTime } from "./relative-time"

/**
 * The preview fixes the clock at noon UTC on 3 March 2026, so "how long ago" reads the same on
 * every run. Each story reads in US English on UTC's clock.
 */
const meta = preview.meta({
  component: RelativeTime,
  args: { date: "2026-03-03T09:00:00Z", locale: "en-US", timeZone: "UTC" },
  decorators: [withTooltips],
  render: args => (
    <span className="text-sm text-ink-secondary">
      <RelativeTime {...args} />
    </span>
  ),
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    const time = canvas.getByText("3 hours ago")
    await expect(time).toHaveAttribute("datetime", "2026-03-03T09:00:00.000Z")
    await userEvent.hover(time)
    await expectTooltip(/March 3, 2026/)
  },
})

/** Under a minute old reads as now. */
export const JustNow = meta.story({
  args: { date: "2026-03-03T11:59:40Z" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("time")).toHaveTextContent("now")
  },
})

/** Abbreviated, and cut to the fewest letters for a table column. */
export const AgoStyles = meta.story({
  render: args => (
    <div className="flex flex-col gap-1 text-sm text-ink-secondary">
      <RelativeTime {...args} agoStyle="long" />
      <RelativeTime {...args} agoStyle="short" />
      <RelativeTime {...args} agoStyle="narrow" />
    </div>
  ),
})

/** The calendar day, for a fixed fact such as when a record was created. */
export const DateReading = meta.story({
  args: { date: "2025-11-18T09:30:00Z", reading: "date" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("time")).toHaveTextContent("Nov 18, 2025")
  },
})

/** Your own short reading, with the full moment still on hover. */
export const CustomReading = meta.story({ args: { children: "09:00" } })

/** How long ago over the same instant on several clocks. */
export const WithStamps = meta.story({
  args: {
    tooltip: "3 hours ago",
    stamps: [
      { label: "UTC", date: "Mar 3, 2026", clock: "09:00:00" },
      { label: "PST", date: "Mar 3, 2026", clock: "01:00:00" },
    ],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("time"))
    await expectTooltip("01:00:00")
  },
})
