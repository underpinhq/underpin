import { expect } from "storybook/test"
import preview from "../../../.storybook/preview"
import { Input } from "./input"
import { Label } from "./label"

const meta = preview.meta({
  component: Label,
  args: { children: "Site name" },
})

export const Default = meta.story()

/** Screen readers skip the decorative asterisk. */
export const Required = meta.story({ args: { isRequired: true } })

/** Match `htmlFor` to the input’s ID so clicking the label focuses the field. */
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
