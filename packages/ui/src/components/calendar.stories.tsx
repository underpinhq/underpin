import { useState } from "react"
import { expect } from "storybook/test"
import preview from "../../.storybook/preview"
import { Calendar, type CalendarRange } from "./calendar"

/**
 * The preview fixes the clock at noon UTC on Tuesday 3 March 2026, so every story opens on
 * March 2026 with the 3rd marked as today.
 */
const meta = preview.meta({
  component: Calendar,
  args: { mode: "single" },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    const day = canvas.getByRole("button", { name: /, 10 March 2026/ })
    await userEvent.click(day)
    await expect(day.closest("[role=gridcell]")).toHaveAttribute("aria-selected", "true")
  },
})

export const Selected = meta.story({ args: { selected: new Date("2026-03-12T12:00:00Z") } })

function RangeCalendar() {
  const [range, setRange] = useState<CalendarRange | undefined>({
    from: new Date("2026-03-09T12:00:00Z"),
    to: new Date("2026-03-18T12:00:00Z"),
  })

  return <Calendar mode="range" numberOfMonths={2} selected={range} onSelect={setRange} />
}

/** Two months side by side, the days between a range's ends tinted as one band. */
export const Range = meta.story({
  render: () => <RangeCalendar />,
  play: async ({ canvas, userEvent }) => {
    const day = canvas.getByRole("button", { name: /, 25 March 2026/ })
    await userEvent.click(day)
    await expect(day.closest("[role=gridcell]")).toHaveAttribute("aria-selected", "true")
  },
})

/** Days outside the bounds are greyed out and cannot be picked. */
export const DisabledDays = meta.story({
  args: {
    disabled: [{ before: new Date("2026-03-03T00:00:00Z") }, { dayOfWeek: [0, 6] }],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /, 2 March 2026/ })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: /, 7 March 2026/ })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: /, 4 March 2026/ })).toBeEnabled()
  },
})

/** Spread across its container, for a single month filling a phone-width sheet. */
export const Fluid = meta.story({
  args: { fluid: true },
  decorators: [
    Story => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
})
