import { expect, fn } from "storybook/test"
import { expectTooltip } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { ArrowUpRightIcon, DeleteIcon, SettingsIcon } from "../../lib/icons"
import { RowAction } from "./row-action"

const meta = preview.meta({
  component: RowAction,
  args: {
    label: "Settings for Reporting",
    tooltip: "Settings",
    icon: <SettingsIcon />,
    onClick: fn(),
  },
})

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const button = canvas.getByRole("button", { name: args.label })
    await userEvent.hover(button)
    await expectTooltip(args.tooltip)
    await userEvent.click(button)
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
})

export const Link = meta.story({
  args: {
    label: "Open Reporting",
    tooltip: "Open",
    icon: <ArrowUpRightIcon />,
    // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- RowAction supplies the name.
    render: <a href="#reporting" />,
    onClick: undefined,
  },
  play: async ({ canvas, args, userEvent }) => {
    const link = canvas.getByRole("link", { name: args.label })
    await userEvent.hover(link)
    await expectTooltip(args.tooltip)
    await expect(link).toHaveAttribute("href", "#reporting")
  },
})

export const Danger = meta.story({
  args: { label: "Delete Reporting", tooltip: "Delete", icon: <DeleteIcon />, tone: "danger" },
})

export const Disabled = meta.story({
  args: { disabled: true, render: Link.input.args.render },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("button", { name: args.label })).toBeDisabled()
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument()
  },
})

export const Pending = meta.story({
  args: { isPending: true },
  play: async ({ canvas, args }) => {
    const button = canvas.getByRole("button", { name: args.label })
    await expect(button).toHaveAttribute("aria-busy", "true")
    await expect(button).toBeDisabled()
  },
})
