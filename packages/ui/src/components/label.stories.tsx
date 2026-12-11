import { expect } from "storybook/test"
import preview from "../../.storybook/preview"
import { Input } from "./input"
import { Label } from "./label"

const meta = preview.meta({
  component: Label,
  args: { children: "Site name" },
})

export const Default = meta.story()

/** The star is drawn in CSS and hidden from a screen reader. */
export const Required = meta.story({ args: { isRequired: true } })

/** With `htmlFor`, a click on the label focuses its field. */
export const WithField = meta.story({
  args: { htmlFor: "label-site-name" },
  render: args => (
    <div className="flex w-72 flex-col gap-2">
      <Label {...args} />
      <Input id="label-site-name" placeholder="Acme" />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText("Site name"))
    await expect(canvas.getByRole("textbox", { name: "Site name" })).toHaveFocus()
  },
})
