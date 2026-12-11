import { DAILY_VISITS, formatNumber } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { Sparkline } from "./sparkline"

const VISITS = DAILY_VISITS.map(point => point.value)

/** A sparkline fills the box its class gives it, so each story sets one a list row would. */
const meta = preview.meta({
  component: Sparkline,
  args: { data: VISITS, className: "h-16 w-64" },
})

export const Default = meta.story()

export const Colors = meta.story({
  render: args => (
    <div className="flex flex-col gap-4">
      <Sparkline {...args} color="var(--color-chart-1)" />
      <Sparkline {...args} color="var(--color-chart-2)" />
      <Sparkline {...args} color="var(--color-chart-3)" />
    </div>
  ),
})

export const ThickStroke = meta.story({ args: { strokeWidth: 2.5 } })

/** The line wipes in as it enters the page. */
export const Animated = meta.story({ args: { animated: true } })

/** A site with no visits yet draws its baseline at the bottom of the box. */
export const Flat = meta.story({ args: { data: VISITS.map(() => 0) } })

/** A row in a site list, beside the figure it sketches. */
export const InRow = meta.story({
  args: { className: "h-8 w-24" },
  render: args => (
    <div className="flex w-80 items-center justify-between gap-4 text-sm">
      <span className="font-medium">acme.test</span>
      <Sparkline {...args} />
      <span className="text-ink-muted tabular-nums">{formatNumber(184_210)}</span>
    </div>
  ),
})
