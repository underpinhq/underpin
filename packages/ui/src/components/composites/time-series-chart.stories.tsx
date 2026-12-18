import { expect, fn, waitFor } from "storybook/test"
import {
  DAILY_CHART_FORMATS,
  DAILY_SOURCES,
  DAILY_VISITORS,
  DAILY_VISITS,
  formatCurrency,
  formatNumber,
} from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { type TimeSeriesNote, TimeSeriesChart, TimeSeriesChartSkeleton } from "./time-series-chart"

const VISITS = DAILY_VISITS.map(({ date, value, partial }) => ({ date, value, partial }))

const NOTES: TimeSeriesNote[] = [
  { date: new Date("2026-02-10T00:00:00Z"), text: "Launch post went out", author: "Ana" },
  { date: new Date("2026-02-24T00:00:00Z"), text: "Pricing page redesign shipped" },
  { date: new Date("2026-02-24T00:00:00Z"), text: "Newsletter sent", author: "Sam" },
]

function formatRate(value: number) {
  return `${formatNumber(value)}%`
}

// Use the preview clock to keep the 30-day window stable.
const meta = preview.meta({
  component: TimeSeriesChart,
  subcomponents: { TimeSeriesChartSkeleton },
  args: {
    data: VISITS,
    label: "Visitors",
    "aria-label": "Visitors over the last 30 days",
    ...DAILY_CHART_FORMATS,
  },
  parameters: { layout: "padded" },
})

export const Default = meta.story({
  play: async ({ canvasElement }) => {
    // The chart loads on demand, so wait for the plot to replace its skeleton.
    await waitFor(() => expect(canvasElement.querySelector("svg[role]")).not.toBeNull(), {
      timeout: 5000,
    })
  },
})

/** See [ChartTooltipContent](?path=/docs/components-primitives-chart--docs) for the comparison markers and figures. */
export const ComparedPeriod = meta.story({
  args: {
    data: DAILY_VISITORS,
  },
})

export const LinearCurve = meta.story({ args: { curve: "linear" } })

export const Colored = meta.story({ args: { color: "var(--color-chart-3)" } })

/** Sales use a separate axis on the left. */
export const WithBars = meta.story({
  args: {
    data: DAILY_VISITS.map(({ date, value, bar, partial }) => ({ date, value, bar, partial })),
    barLabel: "Revenue",
    formatBarTick: formatCurrency,
    formatBarValue: formatCurrency,
  },
})

export const Bars = meta.story({
  args: {
    data: DAILY_VISITS.map(({ date, bar, outline, partial }) => ({
      date,
      value: 0,
      bar,
      outline,
      partial,
    })),
    shape: "bar",
    label: "Revenue",
    "aria-label": "Revenue over the last 30 days",
    barLabel: "Net revenue",
    outlineLabel: "Refunds",
    formatTick: formatCurrency,
    formatValue: formatCurrency,
  },
})

/** Hatching marks the comparison period. */
export const BarsCompared = Bars.extend({
  args: {
    data: DAILY_VISITS.map(({ date, bar, partial }, index) => ({
      date,
      value: 0,
      bar,
      previous: Math.round((bar ?? 0) * (0.8 + (index % 5) * 0.06)),
      partial,
    })),
  },
})

export const MultiSeries = meta.story({
  args: {
    data: DAILY_SOURCES,
    "aria-label": "Visitors by source over the last 30 days",
    series: [
      { key: "search", label: "Search" },
      { key: "social", label: "Social" },
      { key: "direct", label: "Direct" },
    ],
  },
})

/** Omit totals for metrics that cannot be summed across days. */
export const MultiSeriesWithoutTotals = MultiSeries.extend({ args: { seriesTotals: false } })

export const WithNotes = meta.story({ args: { notes: NOTES } })

/** Fix the domain at 0–100 for a percentage. */
export const FixedDomain = meta.story({
  args: {
    data: VISITS.map(({ date, partial }, index) => ({
      date,
      value: 38 + Math.round(Math.sin(index / 3) * 9),
      partial,
    })),
    label: "Bounce rate",
    "aria-label": "Bounce rate over the last 30 days",
    domain: [0, 100],
    formatTick: formatRate,
    formatValue: formatRate,
  },
})

export const Clickable = meta.story({
  args: { onPointClick: fn(), pointClickHint: "Click to see this day" },
})

/** Extend the axis beyond the available data to show the full date range. */
export const AxisEnd = meta.story({
  args: { data: VISITS.slice(0, 26), axisEnd: new Date("2026-03-04T00:00:00Z") },
})

/** A single observation appears as a dot. */
export const SinglePoint = meta.story({ args: { data: VISITS.slice(-1) } })

/** Hide value labels to make room for a narrow plot. */
export const HiddenValueAxis = meta.story({
  args: { hideValueAxis: true },
  decorators: [Story => <div className="w-72">{Story()}</div>],
})

export const Loading = meta.story({
  render: ({ className }) => <TimeSeriesChartSkeleton className={className} />,
})

export const CustomSkeletonHeight = Loading.extend({
  args: { className: "h-48" },
  play: async ({ canvasElement }) => {
    const skeleton = canvasElement.querySelector<HTMLElement>('[aria-hidden="true"]')
    await expect(skeleton?.offsetHeight).toBe(192)
  },
})
