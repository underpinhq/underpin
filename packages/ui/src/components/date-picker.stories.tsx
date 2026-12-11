import { expect, fn, screen, waitFor } from "storybook/test"
import { useStoryValue } from "../../.storybook/decorators"
import { expectTooltip } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import { dateFormat } from "../lib/intl"
import { DatePicker } from "./date-picker"
import { DatePickerTrigger } from "./date-picker-trigger"

const dayFormat = dateFormat("en-US", { dateStyle: "medium", timeZone: "UTC" })

/** Names a "YYYY-MM-DD" day in US English, as an app's own formatter would. */
function formatDay(day: string) {
  return dayFormat.format(new Date(`${day}T00:00:00Z`))
}

/**
 * The preview fixes the clock at noon UTC on 3 March 2026, so the calendar opens on March. The
 * calendar renders in a portal: query it through `screen`.
 */
const meta = preview.meta({
  component: DatePicker,
  subcomponents: { DatePickerTrigger },
  args: { value: "", onChange: fn(), formatDay, "aria-label": "Launch date" },
  decorators: [
    // A field fills its container, so each story gives it the width of a form column.
    Story => (
      <div className="w-56">
        <Story />
      </div>
    ),
  ],
  // The picker is controlled, so the story holds its value and still reports each change.
  render: function Render(args) {
    const [value, setValue] = useStoryValue(args.value)

    return (
      <DatePicker
        {...args}
        value={value}
        onChange={next => {
          setValue(next)
          args.onChange(next)
        }}
      />
    )
  },
})

/** Waits for the calendar to finish its entry animation, which starts transparent. */
async function expectCalendar() {
  const grid = await screen.findByRole("grid")
  await waitFor(() => expect(grid).toBeVisible())
}

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: /^Launch date/ })
    await expect(trigger).toHaveTextContent("Pick a date")
    await userEvent.click(trigger)
    await expectCalendar()
    await userEvent.click(screen.getByRole("button", { name: /, 20 March 2026/ }))
    await expect(args.onChange).toHaveBeenCalledWith("2026-03-20")
    await expect(trigger).toHaveTextContent("Mar 20, 2026")
  },
})

export const Filled = meta.story({ args: { value: "2026-03-20" } })

/** Days before `min` and after `max` cannot be picked. */
export const Bounded = meta.story({
  args: { value: "2026-03-10", min: "2026-03-03", max: "2026-03-31" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Launch date/ }))
    await expectCalendar()
    await expect(screen.getByRole("button", { name: /, 2 March 2026/ })).toBeDisabled()
  },
})

/** An optional date offers Clear under the calendar. */
export const Clearable = meta.story({
  args: { value: "2026-03-20", clearable: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Launch date/ }))
    await expectCalendar()
    await userEvent.click(screen.getByRole("button", { name: "Clear" }))
    await expect(args.onChange).toHaveBeenCalledWith("")
  },
})

export const Invalid = meta.story({ args: { "aria-invalid": true } })

export const Disabled = meta.story({
  args: { value: "2026-03-20", disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /^Launch date/ })).toBeDisabled()
  },
})

/** Stays focusable, says why in a tooltip, and never opens. */
export const DisabledReason = meta.story({
  args: { value: "2026-03-20", disabledReason: "The launch date is locked once a site is live." },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Launch date/ }))
    await expectTooltip("The launch date is locked once a site is live.")
    await expect(screen.queryByRole("grid")).toBeNull()
  },
})

/** The trigger alone, as a form shows it while the picker itself still loads. */
export const Trigger = meta.story({
  args: { value: "2026-03-20" },
  render: args => (
    <DatePickerTrigger
      value={args.value}
      placeholder={args.placeholder}
      formatDay={args.formatDay}
      aria-label={args["aria-label"]}
    />
  ),
})

export const TriggerSizes = meta.story({
  render: args => (
    <div className="flex flex-col gap-2">
      {(["sm", "md", "lg"] as const).map(size => (
        <DatePickerTrigger
          key={size}
          size={size}
          value={args.value}
          placeholder={args.placeholder}
          formatDay={args.formatDay}
          aria-label={`${args["aria-label"]}, ${size}`}
        />
      ))}
    </div>
  ),
})
