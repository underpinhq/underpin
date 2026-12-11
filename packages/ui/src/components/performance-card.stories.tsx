import { expect, fn, waitFor } from "storybook/test"
import {
  DAILY_VISITS,
  formatCompact,
  formatCurrency,
  formatLongDate,
  formatNumber,
  formatShortDate,
  nextDay,
} from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { ChevronDownIcon } from "../lib/icons"
import { Button } from "./button"
import { CardHeader, CardPanel } from "./card"
import { EmptyState } from "./empty-state"
import { ErrorState } from "./error-state"
import { PerformanceCard, type PerformanceSeries } from "./performance-card"
import { Trend } from "./trend"

/** The readings every chart of the card shares. */
const CHART = {
  formatTick: formatCompact,
  formatValue: formatNumber,
  formatDate: formatShortDate,
  formatTooltipDate: formatLongDate,
  bucketEnd: nextDay,
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0)
}

const VISITORS = DAILY_VISITS.map(({ date, value, previous, partial }) => ({
  date,
  value,
  previous,
  partial,
}))
const REVENUE = DAILY_VISITS.map(({ date, bar, partial }) => ({
  date,
  value: 0,
  bar,
  partial,
}))
const PAGEVIEWS = DAILY_VISITS.map(({ date, value, partial }, index) => ({
  date,
  value: Math.round(value * (2.3 + Math.sin(index / 5) * 0.2)),
  partial,
}))

const SERIES: PerformanceSeries[] = [
  {
    id: "visitors",
    label: "Visitors",
    value: sum(VISITORS.map(point => point.value)),
    format: formatNumber,
    hint: "vs. last month",
    trend: <Trend change={0.12} locale="en-US" />,
    chart: { ...CHART, data: VISITORS, label: "Visitors" },
  },
  {
    id: "pageviews",
    label: "Pageviews",
    value: sum(PAGEVIEWS.map(point => point.value)),
    format: formatNumber,
    hint: "vs. last month",
    trend: <Trend change={0.04} locale="en-US" />,
    chart: { ...CHART, data: PAGEVIEWS, label: "Pageviews" },
  },
  {
    id: "revenue",
    label: "Revenue",
    value: sum(REVENUE.map(point => point.bar ?? 0)),
    format: formatCurrency,
    hint: "vs. last month",
    tooltip: "Sales after refunds, in US dollars.",
    trend: <Trend change={-0.06} locale="en-US" />,
    chart: {
      ...CHART,
      data: REVENUE,
      label: "Revenue",
      shape: "bar",
      barLabel: "Revenue",
      formatTick: formatCurrency,
      formatValue: formatCurrency,
    },
  },
  {
    id: "lifetime",
    label: "All-time visitors",
    value: 1_284_330,
    format: formatNumber,
    hint: "since launch",
  },
]

/** The card's title, and a range control the page would own. */
const HEADER = (
  <CardPanel size="none" className="px-4 pt-4 pb-3 md:px-5">
    <CardHeader
      size="panel"
      title="Performance"
      actions={
        <Button variant="secondary" size="sm" suffix={<ChevronDownIcon />}>
          Last 30 days
        </Button>
      }
    />
  </CardPanel>
)

/** The card spans a dashboard's full content width. */
const meta = preview.meta({
  component: PerformanceCard,
  args: { header: HEADER, series: SERIES, onValueChange: fn() },
  parameters: { layout: "padded" },
})

/** Picking another figure draws its chart. */
export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const pageviews = canvas.getByRole("button", { name: /^Pageviews/ })
    await userEvent.click(pageviews)
    await expect(pageviews).toHaveAttribute("aria-pressed", "true")
    await expect(args.onValueChange).toHaveBeenCalledWith("pageviews")
    await waitFor(() => expect(canvas.getByLabelText("Pageviews")).toBeInTheDocument(), {
      timeout: 5000,
    })
  },
})

export const WithoutHeader = meta.story({ args: { header: undefined } })

/** A lone chart needs no picking, so its figure is not a button. */
export const SingleSeries = meta.story({ args: { series: SERIES.slice(0, 1) } })

/** The page keeps the selection, such as in the URL. */
export const Controlled = meta.story({ args: { value: "revenue" } })

export const WithFootnote = meta.story({
  args: { footnote: "Today’s figures are still coming in." },
})

export const Loading = meta.story({ args: { isLoading: true } })

/** The figures load apart from the chart. */
export const StripLoading = meta.story({ args: { isStripLoading: true } })

/** An earlier range's data stays on screen, dimmed, while the next one loads. */
export const Placeholder = meta.story({ args: { isPlaceholder: true } })

/** No data to draw in the range. */
export const Empty = meta.story({
  args: {
    series: SERIES.map(item =>
      item.chart ? { ...item, chart: { ...item.chart, data: [] } } : item,
    ),
  },
})

export const CustomEmpty = Empty.extend({
  args: {
    empty: (
      <EmptyState
        title="No visitors yet"
        description="Add the script to your site to start counting."
        className="h-64 justify-center"
      />
    ),
  },
})

/** The chart failed to load, with nothing to draw in its place. */
export const ChartError = Empty.extend({ args: { error: <ErrorState onRetry={fn()} /> } })

/** The figures failed to load, so none of them reads as a zero. */
export const StripError = meta.story({
  args: {
    stripError: { title: "Couldn’t load the figures", onRetry: fn() },
  },
})

export const Phone = meta.story({ globals: { viewport: { value: "mobile1", isRotated: false } } })
