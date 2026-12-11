import { expect } from "storybook/test"
import { expectTooltip, withTooltips } from "../../.storybook/decorators"
import { formatNumber, formatPercent } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { InfoIcon, SettingsIcon } from "../lib/icons"
import { Button } from "./button"
import { Kbd } from "./kbd"
import { Tooltip, TooltipFigures, TooltipPanel } from "./tooltip"

/**
 * Every tooltip shares one popup, which the app's `TooltipProvider` mounts. Each story wraps
 * itself in one, and its `play` hovers the trigger, since a tooltip opens on hover and focus.
 */
const meta = preview.meta({
  component: Tooltip,
  subcomponents: { TooltipFigures, TooltipPanel },
  args: {
    tooltip: "Settings",
    children: <Button variant="secondary" prefix={<SettingsIcon />} aria-label="Settings" />,
  },
  decorators: [withTooltips],
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("button", { name: "Settings" }))
    await expectTooltip("Settings")
  },
})

/** Opens on keyboard focus too. */
export const OnFocus = meta.story({
  args: {
    tooltip: (
      <>
        Search <Kbd keys="/" />
      </>
    ),
    children: <Button variant="secondary">Search</Button>,
  },
  play: async ({ userEvent }) => {
    await userEvent.tab()
    await expectTooltip("Search")
  },
})

/** A sentence of explanation stays on one line up to its ceiling, then wraps left-aligned. */
export const LongText = meta.story({
  args: {
    tooltip:
      "Visitors are counted once per day per site, so a person who comes back tomorrow counts again.",
    children: (
      <button type="button" aria-label="How visitors are counted" className="text-ink-muted">
        <InfoIcon className="size-4" />
      </button>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("button", { name: "How visitors are counted" }))
    await expectTooltip(/Visitors are counted/)
  },
})

export const Sides = meta.story({
  render: () => (
    <div className="grid grid-cols-2 gap-3">
      {(["top", "right", "bottom", "left"] as const).map(side => (
        <Tooltip key={side} tooltip={`On the ${side}`} side={side}>
          <Button variant="secondary">{side}</Button>
        </Tooltip>
      ))}
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.hover(canvas.getByRole("button", { name: "left" }))
    await expectTooltip("On the left")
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
  args: { tooltip: undefined, children: <Button variant="secondary">Settings</Button> },
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Settings" })
    await userEvent.hover(button)
    await expect(button).not.toHaveAttribute("data-popup-open")
  },
})

/** The panel alone, for a surface something else positions, such as a chart's hover card. */
export const Panel = meta.story({
  render: () => (
    <TooltipPanel variant="rich">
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
