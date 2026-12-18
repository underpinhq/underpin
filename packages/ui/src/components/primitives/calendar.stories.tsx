import { useState } from "react"
import { expect } from "storybook/test"
import preview from "../../../.storybook/preview"
import { Calendar, type CalendarRange } from "./calendar"

// Storybook fixes the clock at noon UTC on 3 March 2026.
const meta = preview.meta({
  component: Calendar,
  args: { mode: "single" },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    const day = canvas.getByRole("button", { name: /March 10, 2026/ })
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

export const Range = meta.story({
  render: () => <RangeCalendar />,
  play: async ({ canvas, userEvent }) => {
    const day = canvas.getByRole("button", { name: /March 25, 2026/ })
    await userEvent.click(day)
    await expect(day.closest("[role=gridcell]")).toHaveAttribute("aria-selected", "true")
  },
})

export const DisabledDays = meta.story({
  args: {
    disabled: [{ before: new Date("2026-03-03T00:00:00Z") }, { dayOfWeek: [0, 6] }],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /March 2, 2026/ })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: /March 7, 2026/ })).toBeDisabled()
    await expect(canvas.getByRole("button", { name: /March 4, 2026/ })).toBeEnabled()
  },
})

/** Use `fluid` to fill a phone sheet with a single month. */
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
