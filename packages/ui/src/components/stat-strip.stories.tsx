import { useState } from "react"
import { expect } from "storybook/test"
import { formatCurrency, formatNumber, formatPercent } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { Card } from "./card"
import { StatStrip, StatStripItem } from "./stat-strip"
import { Trend } from "./trend"

const STATS = [
  { id: "visitors", label: "Visitors", value: 36_650, format: formatNumber, change: 0.12 },
  { id: "pageviews", label: "Pageviews", value: 91_204, format: formatNumber, change: 0.04 },
  { id: "revenue", label: "Revenue", value: 10_173, format: formatCurrency, change: -0.06 },
  {
    id: "bounce",
    label: "Bounce rate",
    value: 0.41,
    format: formatPercent,
    change: -0.03,
    invert: true,
  },
  { id: "duration", label: "Visit time", value: "2m 14s", change: 0 },
  { id: "conversion", label: "Conversion", value: 0.028, format: formatPercent, change: 0.31 },
]

/** A strip of the first `count` stats, each with its change against last month. */
function Items({ count, loading }: { count: number; loading?: boolean }) {
  return STATS.slice(0, count).map(stat => (
    <StatStripItem
      key={stat.id}
      label={stat.label}
      value={stat.value}
      format={stat.format}
      loading={loading}
      hint="vs. last month"
      trend={<Trend change={stat.change} invert={stat.invert} locale="en-US" />}
    />
  ))
}

/** The strip lays its items out against its own width, so the stories run on the page's. */
const meta = preview.meta({
  component: StatStrip,
  subcomponents: { StatStripItem },
  args: { children: <Items count={4} /> },
  parameters: { layout: "padded" },
})

export const Default = meta.story()

export const Three = meta.story({ args: { children: <Items count={3} /> } })

/** Five or six stats need the wider breakpoint before they share one row. */
export const Wide = meta.story({ args: { row: "wide", children: <Items count={6} /> } })

/** A band of the card it shares with a chart, with no surface of its own. */
export const Track = meta.story({
  args: { variant: "track" },
  render: args => (
    <Card>
      <StatStrip {...args} />
      <div className="h-24 border-t" />
    </Card>
  ),
})

export const Loading = meta.story({ args: { children: <Items count={4} loading /> } })

/** Items are toggle buttons that pick the chart beside them. */
export const Selectable = meta.story({
  args: { variant: "track" },
  render: function Render(args) {
    const [selected, setSelected] = useState("visitors")

    return (
      <Card>
        <StatStrip {...args}>
          {STATS.slice(0, 4).map(stat => (
            <StatStripItem
              key={stat.id}
              label={stat.label}
              value={stat.value}
              format={stat.format}
              trend={<Trend change={stat.change} invert={stat.invert} locale="en-US" />}
              selected={stat.id === selected}
              onSelect={() => setSelected(stat.id)}
            />
          ))}
        </StatStrip>
        <div className="h-24 border-t" />
      </Card>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const revenue = canvas.getByRole("button", { name: /^Revenue .*\$10,173/ })
    await userEvent.click(revenue)
    await expect(revenue).toHaveAttribute("aria-pressed", "true")
    await expect(canvas.getByRole("button", { name: /^Visitors .*36,650/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    )
  },
})

/** A shortened label keeps its full name for a screen reader. */
export const ShortLabel = meta.story({
  args: {
    children: (
      <>
        <StatStripItem label="RPV" name="Revenue per visitor" value="$0.28" />
        <StatStripItem
          label="Visitors"
          value={36_650}
          format={formatNumber}
          description="People who opened at least one page."
        />
      </>
    ),
  },
})

/** The hint folds away, as it does while a range has nothing to compare with. */
export const HiddenHint = meta.story({
  args: {
    children: (
      <>
        <StatStripItem
          label="Visitors"
          value={36_650}
          format={formatNumber}
          hint="vs. last month"
          hintHidden
        />
        <StatStripItem
          label="Revenue"
          value={10_173}
          format={formatCurrency}
          hint="vs. last month"
          hintHidden
        />
      </>
    ),
  },
})

export const Phone = meta.story({ globals: { viewport: { value: "mobile1", isRotated: false } } })
