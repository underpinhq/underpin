import { useState } from "react"
import { expect, fn } from "storybook/test"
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
  // The route owns the view, so the story holds it and still reports what the URL would get.
  render: function Render({ value: initial, onChange, ...args }) {
    const [value, setValue] = useState(initial)

    return (
      <ViewPicker
        {...args}
        value={value}
        onChange={next => {
          setValue(next ?? args.defaultValue)
          onChange(next)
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
