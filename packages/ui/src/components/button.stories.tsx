import { expect, fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { PlusIcon, SettingsIcon } from "../lib/icons"
import { Button } from "./button"

const meta = preview.meta({
  component: Button,
  args: { children: "Save changes", onClick: fn() },
})

export const Primary = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save changes" }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
})

export const Secondary = meta.story({ args: { variant: "secondary" } })

export const Soft = meta.story({ args: { variant: "soft" } })

export const Ghost = meta.story({ args: { variant: "ghost" } })

export const Danger = meta.story({ args: { tone: "danger", children: "Delete site" } })

export const DangerSecondary = meta.story({
  args: { variant: "secondary", tone: "danger", children: "Delete site" },
})

export const Sizes = meta.story({
  render: args => (
    <div className="flex items-center gap-2">
      <Button {...args} size="xs" />
      <Button {...args} size="sm" />
      <Button {...args} size="md" />
      <Button {...args} size="lg" />
    </div>
  ),
})

export const WithIcon = meta.story({ args: { prefix: <PlusIcon />, children: "New site" } })

export const IconOnly = meta.story({
  args: {
    variant: "secondary",
    prefix: <SettingsIcon />,
    children: undefined,
    "aria-label": "Settings",
  },
})

export const Pending = meta.story({
  args: { isPending: true },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Save changes" })
    await expect(button).toBeDisabled()
    await expect(button).toHaveAttribute("aria-busy", "true")
  },
})

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Save changes" })).toBeDisabled()
  },
})
