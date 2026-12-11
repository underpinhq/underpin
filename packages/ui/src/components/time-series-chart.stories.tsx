import { expect, fn, waitFor } from "storybook/test"
import {
  DAILY_CHART_FORMATS,
  DAILY_SOURCES,
  DAILY_VISITORS,
  DAILY_VISITS,
  formatCurrency,
  formatNumber,
} from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { type TimeSeriesNote, TimeSeriesChart, TimeSeriesChartSkeleton } from "./time-series-chart"

/** The daily visits alone, with no compared period, sales or refunds. */
const VISITS = DAILY_VISITS.map(({ date, value, partial }) => ({ date, value, partial }))

/** Notes pinned to days of the visits, two of them on the same day. */
const NOTES: TimeSeriesNote[] = [
  { date: new Date("2026-02-10T00:00:00Z"), text: "Launch post went out", author: "Ana" },
  { date: new Date("2026-02-24T00:00:00Z"), text: "Pricing page redesign shipped" },
  { date: new Date("2026-02-24T00:00:00Z"), text: "Newsletter sent", author: "Sam" },
]

/** A rate in whole percent points, as the bounce rate reads. */
function formatRate(value: number) {
  return `${formatNumber(value)}%`
}

/**
 * Every story draws the same 30 days up to the preview's fixed date, so the axis and the
 * figures read the same on every run.
 */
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

/** The chart loads its code on demand, so a story waits for the plot to replace the skeleton. */
async function findPlot(canvasElement: HTMLElement) {
  await waitFor(() => expect(canvasElement.querySelector("svg[role]")).not.toBeNull(), {
    timeout: 5000,
  })
}

export const Default = meta.story({
  play: async ({ canvasElement }) => {
    await findPlot(canvasElement)
  },
})

export const ComparedPeriod = meta.story({
  args: {
    data: DAILY_VISITORS,
  },
})

export const LinearCurve = meta.story({ args: { curve: "linear" } })

export const Colored = meta.story({ args: { color: "var(--color-chart-3)" } })

/** Sales as bars behind the visitors line, on their own left-hand axis. */
export const WithBars = meta.story({
  args: {
    data: DAILY_VISITS.map(({ date, value, bar, partial }) => ({ date, value, bar, partial })),
    barLabel: "Revenue",
    formatBarTick: formatCurrency,
    formatBarValue: formatCurrency,
  },
})

/** The bars alone, with the refunds stacked on the days that had any. */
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

/** Bars beside the same days of the month before, which draw hatched. */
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

/** For a metric that does not add up across days, the legend names the lines alone. */
export const MultiSeriesWithoutTotals = MultiSeries.extend({ args: { seriesTotals: false } })

export const WithNotes = meta.story({ args: { notes: NOTES } })

/** A rate pinned to 0–100, rather than a rounded top over the data. */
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

/** A click on a day opens it; the tooltip's foot says so. */
export const Clickable = meta.story({
  args: { onPointClick: fn(), pointClickHint: "Click to see this day" },
})

/** The axis runs on to the end of the range, past the last day with data. */
export const AxisEnd = meta.story({
  args: { data: VISITS.slice(0, 26), axisEnd: new Date("2026-03-04T00:00:00Z") },
})

/** One day of data draws as a dot, since a line needs two points. */
export const SinglePoint = meta.story({ args: { data: VISITS.slice(-1) } })

/** No value labels, for a plot too narrow to give them room. */
export const HiddenValueAxis = meta.story({
  args: { hideValueAxis: true },
  decorators: [Story => <div className="w-72">{Story()}</div>],
})

/** The chart's place while its data or its code loads. */
export const Loading = meta.story({
  render: ({ className }) => <TimeSeriesChartSkeleton className={className} />,
})
