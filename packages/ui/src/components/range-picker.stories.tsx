import { DirectionProvider } from "@base-ui/react/direction-provider"
import { expect, fn, screen, waitFor } from "storybook/test"
import { useStoryValue } from "../../.storybook/decorators"
import { expectTooltip } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import { MenuCheckboxItem, MenuSeparator } from "./menu"
import { RangePicker, type RangePickerPreset } from "./range-picker"

type Range = "today" | "7d" | "30d" | "month" | "year" | "all"

const PRESETS: RangePickerPreset<Range>[][] = [
  [
    { value: "today", label: "Today", shortcut: "D" },
    { value: "7d", label: "Last 7 days", shortcut: "W" },
    { value: "30d", label: "Last 30 days", shortcut: "T" },
  ],
  [
    { value: "month", label: "This month", shortcut: "M" },
    { value: "year", label: "This year", shortcut: "Y" },
  ],
  [{ value: "all", label: "All time" }],
]

/**
 * The menu renders in a portal and opens from its trigger: query it through `screen`. A preset's
 * key picks it from anywhere on the page.
 */
const meta = preview.meta({
  component: RangePicker<Range>,
  args: { value: "7d", presets: PRESETS, onChange: fn() },
  // The picker is controlled, so the story holds its value and still reports each change.
  render: function Render(args) {
    const [value, setValue] = useStoryValue(args.value)

    return (
      <RangePicker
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

/** Waits for the menu to finish its entry animation, which starts transparent. */
async function expectMenu() {
  const menu = await screen.findByRole("menu")
  await waitFor(() => expect(menu).toBeVisible())
}

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Last 7 days" })
    await userEvent.click(trigger)
    await expectMenu()
    await userEvent.click(screen.getByRole("menuitemradio", { name: /This month/ }))
    await expect(args.onChange).toHaveBeenCalledWith("month")
    await expect(canvas.getByRole("button", { name: "This month" })).toBeInTheDocument()
  },
})

/** A preset's key picks it without opening the menu. */
export const Shortcut = meta.story({
  play: async ({ args, userEvent }) => {
    await userEvent.keyboard("y")
    await expect(args.onChange).toHaveBeenCalledWith("year")
  },
})

/** Steps to the range before and after. A step at a bound is greyed out and says why. */
export const WithSteps = meta.story({
  args: {
    value: "month",
    label: "March 2026",
    previous: { label: "Earlier period", target: "February 2026", onStep: fn() },
    next: {
      label: "Later period",
      disabledReason: "No data after this period.",
      onStep: fn(),
    },
  },
  play: async ({ args, canvas, userEvent }) => {
    const previous = canvas.getByRole("button", { name: "Earlier period" })
    await userEvent.hover(previous)
    await expectTooltip("February 2026")
    await userEvent.click(previous)
    await expect(args.previous?.onStep).toHaveBeenCalledOnce()

    await userEvent.hover(canvas.getByRole("button", { name: "Later period" }))
    await expectTooltip("No data after this period.")
  },
})

/** A range no row names: the trigger shows its own label and no row is checked. */
export const CustomRange = meta.story({
  args: { value: undefined, label: "Mar 2 – Mar 9, 2026" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Mar 2 – Mar 9, 2026" }))
    await expectMenu()
    for (const row of screen.getAllByRole("menuitemradio")) {
      await expect(row).not.toBeChecked()
    }
  },
})

/** Rows after the presets, such as a comparison. */
export const WithExtraRows = meta.story({
  args: {
    children: (
      <>
        <MenuSeparator />
        <MenuCheckboxItem defaultChecked>Compare to previous period</MenuCheckboxItem>
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Last 7 days" }))
    await expectMenu()
    await expect(
      screen.getByRole("menuitemcheckbox", { name: "Compare to previous period" }),
    ).toBeChecked()
  },
})

/** `md` in a page header or toolbar, `sm` in a card header beside its small buttons. */
export const Sizes = meta.story({
  args: {
    value: "month",
    label: "March 2026",
    previous: { label: "Earlier period", target: "February 2026", onStep: fn() },
    next: { label: "Later period", target: "April 2026", onStep: fn() },
  },
  render: args => (
    <div className="flex flex-col items-start gap-4">
      <RangePicker {...args} size="sm" />
      <RangePicker {...args} size="md" />
    </div>
  ),
})

/** The arrows and shortcuts follow the reading direction, even with the range menu open. */
export const RightToLeft = WithSteps.extend({
  decorators: [
    Story => (
      <DirectionProvider direction="rtl">
        <div dir="rtl">
          <Story />
        </div>
      </DirectionProvider>
    ),
  ],
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.keyboard("{ArrowRight}")
    await expect(args.previous?.onStep).toHaveBeenCalledOnce()
    const trigger = canvas.getByRole("button", { name: "March 2026" })
    await userEvent.click(trigger)
    await expectMenu()
    await expect(getComputedStyle(trigger).borderTopLeftRadius).toBe("0px")
    await expect(getComputedStyle(trigger).borderTopRightRadius).not.toBe("0px")
    await userEvent.keyboard("{Escape}")
  },
})
