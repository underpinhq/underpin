import { DirectionProvider } from "@base-ui/react/direction-provider"
import { expect, fn, waitFor } from "storybook/test"
import { useStoryValue } from "../../.storybook/decorators"
import preview from "../../.storybook/preview"
import { ViewPicker } from "./view-picker"

type View = "pages" | "referrers" | "countries"

const OPTIONS: { value: View; label: string }[] = [
  { value: "pages", label: "Pages" },
  { value: "referrers", label: "Referrers" },
  { value: "countries", label: "Countries" },
]

const meta = preview.meta({
  component: ViewPicker<View>,
  args: {
    value: "pages",
    defaultValue: "pages",
    options: OPTIONS,
    onChange: fn(),
    "aria-label": "View",
  },
  // The picker is controlled, so the story holds its value and still reports each change.
  render: function Render(args) {
    const [value, setValue] = useStoryValue(args.value)

    return (
      <ViewPicker
        {...args}
        value={value}
        onChange={next => {
          setValue(next ?? args.defaultValue)
          args.onChange(next)
        }}
      />
    )
  },
})

/** The default view writes `undefined`, so the URL drops `?view=`. */
export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Referrers" }))
    await expect(args.onChange).toHaveBeenLastCalledWith("referrers")
    await userEvent.click(canvas.getByRole("radio", { name: "Pages" }))
    await expect(args.onChange).toHaveBeenLastCalledWith(undefined)
  },
})

/** Inside a card. */
export const Plain = meta.story({
  args: { variant: "plain", size: "sm" },
  globals: { backgrounds: { value: "surface" } },
})

/** A narrow row shows which side has more views. Arrow keys move the view into sight. */
export const Narrow = meta.story({
  args: { value: "countries" },
  decorators: [
    Story => (
      <div className="w-36">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas, userEvent }) => {
    const row = canvas.getByRole("radiogroup")
    const last = canvas.getByRole("radio", { name: "Countries" })
    await waitFor(() =>
      expect(last.getBoundingClientRect().right).toBeLessThanOrEqual(
        row.getBoundingClientRect().right + 1,
      ),
    )
    await expect(getComputedStyle(row).maskImage).not.toBe("none")
    await userEvent.click(last)
    await userEvent.keyboard("{ArrowRight}")
    await waitFor(() => expect(canvas.getByRole("radio", { name: "Pages" })).toBeChecked())
    await waitFor(() => expect(row.scrollLeft).toBe(0))
  },
})

/** A right-to-left row starts on the last view and scrolls back to the first. */
export const RightToLeft = meta.story({
  args: { value: "countries" },
  decorators: [
    Story => (
      <DirectionProvider direction="rtl">
        <div dir="rtl" className="w-36">
          <Story />
        </div>
      </DirectionProvider>
    ),
  ],
  play: async ({ canvas, userEvent }) => {
    const row = canvas.getByRole("radiogroup")
    const last = canvas.getByRole("radio", { name: "Countries" })
    await waitFor(() => expect(row.scrollLeft).toBeLessThan(0))
    await expect(last.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      row.getBoundingClientRect().left - 1,
    )
    await userEvent.click(last)
    await userEvent.keyboard("{ArrowLeft}")
    await waitFor(() => expect(canvas.getByRole("radio", { name: "Pages" })).toBeChecked())
    await waitFor(() => expect(row.scrollLeft).toBe(0))
  },
})
