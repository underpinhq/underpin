import { useState } from "react"
import { expect } from "storybook/test"
import preview from "../../.storybook/preview"
import { Button } from "./button"
import { Collapse } from "./collapse"
import { Input } from "./input"
import { Label } from "./label"

function PasswordField() {
  return (
    <div className="flex flex-col gap-2 pt-3">
      <Label htmlFor="collapse-password">Password</Label>
      <Input id="collapse-password" type="password" defaultValue="hunter22" />
    </div>
  )
}

const meta = preview.meta({
  component: Collapse,
  args: { open: true, children: <PasswordField /> },
  decorators: [
    Story => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({})

/** Folded to nothing, and inert, so its field takes no focus. */
export const Closed = meta.story({
  args: { open: false },
  play: async ({ canvas }) => {
    const field = canvas.getByLabelText("Password")
    field.focus()
    await expect(field).not.toHaveFocus()
  },
})

/** A toggle above it, for the animation both ways. */
export const Toggled = meta.story({
  render: function Render(args) {
    const [open, setOpen] = useState(false)

    return (
      <div className="flex flex-col items-start">
        <Button variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
          Protect with a password
        </Button>
        <Collapse {...args} open={open} className="w-full" />
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole("button", { name: "Protect with a password" })
    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute("aria-expanded", "true")
    await expect(canvas.getByLabelText("Password").closest("[inert]")).toBeNull()
  },
})
