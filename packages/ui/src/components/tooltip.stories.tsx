import { expectTooltip, withTooltips } from "../../.storybook/decorators"
import { formatNumber, formatPercent } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { SettingsIcon } from "../lib/icons"
import { Button } from "./button"
import { Kbd } from "./kbd"
import { Tooltip, TooltipFigures, TooltipPanel } from "./tooltip"

/**
 * Every tooltip shares one popup, which the app's `TooltipProvider` mounts. Each story wraps
 * itself in one, and its `play` opens it by hover or focus.
 */
const meta = preview.meta({
  component: Tooltip,
  subcomponents: { TooltipFigures, TooltipPanel },
  args: {
    tooltip: "Settings",
    children: <Button variant="secondary" prefix={<SettingsIcon />} aria-label="Site settings" />,
  },
  decorators: [withTooltips],
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("button", { name: "Site settings" }))
    await expectTooltip("Settings")
  },
})

/** Opens on keyboard focus too. */
export const OnFocus = meta.story({
  args: {
    tooltip: (
      <>
        Settings <Kbd keys="mod+," />
      </>
    ),
  },
  play: async ({ userEvent }) => {
    await userEvent.tab()
    await expectTooltip("Settings")
  },
})

/** A sentence of explanation stays on one line up to its ceiling, then wraps left-aligned. */
export const LongText = meta.story({
  args: {
    tooltip:
      "Settings for this site only. Your account, billing and team live under your avatar, top right.",
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("button", { name: "Site settings" }))
    await expectTooltip(/Settings for this site only/)
  },
})

export const Sides = meta.story({
  render: args => (
    <div className="grid grid-cols-2 gap-3">
      {(["top", "right", "bottom", "left"] as const).map(side => (
        <Tooltip key={side} {...args} side={side}>
          <Button variant="secondary">{side}</Button>
        </Tooltip>
      ))}
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("button", { name: "left" }))
    await expectTooltip("Settings")
  },
})

/** A report rather than an explanation: a title over labelled figures. */
export const Rich = meta.story({
  args: {
    variant: "rich",
    side: "right",
    tooltip: (
      <TooltipFigures
        title="Germany"
        figures={[
          { label: "Visitors", value: formatNumber(18_204) },
          { label: "Pageviews", value: formatNumber(52_931) },
          { label: "Bounce rate", value: formatPercent(0.38) },
        ]}
      />
    ),
    children: <Button variant="secondary">Germany</Button>,
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("button", { name: "Germany" }))
    await expectTooltip("Bounce rate")
  },
})

/** No tooltip, no trigger: the child renders as it is. */
export const Empty = meta.story({
  args: { tooltip: undefined },
})

/** The panel alone, for a surface something else positions, such as a chart's hover card. */
export const Panel = meta.story({
  args: { variant: "rich" },
  render: args => (
    <TooltipPanel variant={args.variant}>
      <TooltipFigures
        title="March 3"
        figures={[
          { label: "Visitors", value: formatNumber(1_204) },
          { label: "Pageviews", value: formatNumber(3_877) },
        ]}
      />
    </TooltipPanel>
  ),
})
