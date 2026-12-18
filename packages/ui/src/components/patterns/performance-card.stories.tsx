import { sumBy } from "@underpin/utils"
import { expect, fn } from "storybook/test"
import {
  DAILY_CHART_FORMATS,
  DAILY_VISITORS,
  DAILY_VISITS,
  formatCurrency,
  formatNumber,
} from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { ChevronDownIcon } from "../../lib/icons"
import { ErrorState } from "../composites/error-state"
import { Button } from "../primitives/button"
import { CardHeader } from "../primitives/card"
import { EmptyState } from "../primitives/empty-state"
import { Heading } from "../primitives/heading"
import { Trend } from "../primitives/trend"
import { PerformanceCard, type PerformanceSeries } from "./performance-card"

const EXPECTED_PLOT_HEIGHT = 256
const PLOT_WAIT = { timeout: 5000 }

// Restore the preview's root size before the next paint, even if a measurement fails.
function measureWithLargeText<T>(measure: () => T) {
  const { style } = document.documentElement
  const previous = style.fontSize
  try {
    style.fontSize = "18px"
    return measure()
  } finally {
    style.fontSize = previous
  }
}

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
    value: sumBy(DAILY_VISITORS, point => point.value),
    format: formatNumber,
    hint: "vs. last month",
    trend: <Trend change={0.12} locale="en-US" />,
    chart: { ...DAILY_CHART_FORMATS, data: DAILY_VISITORS, label: "Visitors" },
  },
  {
    id: "pageviews",
    label: "Pageviews",
    value: sumBy(PAGEVIEWS, point => point.value),
    format: formatNumber,
    hint: "vs. last month",
    trend: <Trend change={0.04} locale="en-US" />,
    chart: { ...DAILY_CHART_FORMATS, data: PAGEVIEWS, label: "Pageviews" },
  },
  {
    id: "revenue",
    label: "Revenue",
    value: sumBy(REVENUE, point => point.bar ?? 0),
    format: formatCurrency,
    hint: "vs. last month",
    tooltip: "Sales after refunds, in US dollars.",
    trend: <Trend change={-0.06} locale="en-US" />,
    chart: {
      ...DAILY_CHART_FORMATS,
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

function withoutData(item: PerformanceSeries) {
  return item.chart ? { ...item, chart: { ...item.chart, data: [] } } : item
}

const HEADER = (
  <CardHeader
    size="panel"
    title="Performance"
    actions={
      <Button variant="secondary" size="sm" suffix={<ChevronDownIcon />}>
        Last 30 days
      </Button>
    }
  />
)

const meta = preview.meta({
  component: PerformanceCard,
  args: { header: HEADER, series: SERIES, onValueChange: fn() },
  parameters: { layout: "padded" },
})

/** Select a figure to switch charts. */
export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const pageviews = canvas.getByRole("button", { name: /^Pageviews/ })
    await userEvent.click(pageviews)
    await expect(pageviews).toHaveAttribute("aria-pressed", "true")
    await expect(args.onValueChange).toHaveBeenCalledWith("pageviews")
    const plot = await canvas.findByLabelText("Pageviews", {}, PLOT_WAIT)
    await expect(plot.getBoundingClientRect().height).toBe(EXPECTED_PLOT_HEIGHT)
  },
})

export const WithoutHeader = meta.story({ args: { header: undefined } })

/** A single figure has no button role. */
export const SingleSeries = meta.story({ args: { series: SERIES.slice(0, 1) } })

/** Control the selection to persist it in the URL. */
export const Controlled = meta.story({ args: { value: "revenue" } })

export const WithFootnote = meta.story({
  args: { footnote: "Today’s figures are still coming in." },
})

export const Loading = meta.story({
  args: { isLoading: true },
  play: async ({ canvasElement }) => {
    const skeleton = canvasElement.querySelector<HTMLElement>(
      '[aria-busy="true"] > [aria-hidden="true"]',
    )
    await expect(skeleton?.offsetHeight).toBe(EXPECTED_PLOT_HEIGHT)
    await expect(measureWithLargeText(() => skeleton?.offsetHeight)).toBe(EXPECTED_PLOT_HEIGHT)
  },
})

export const StripLoading = meta.story({ args: { isStripLoading: true } })

/** The previous range stays visible while the next one loads. */
export const Placeholder = meta.story({ args: { isPlaceholder: true } })

/** A failed refresh leaves the previous figures and plot available. */
export const RefreshError = meta.story({
  args: { error: <ErrorState /> },
  play: async ({ canvas }) => {
    const plot = await canvas.findByLabelText("Visitors", {}, PLOT_WAIT)
    await expect(plot).toBeVisible()
    await expect(plot.getBoundingClientRect().height).toBe(EXPECTED_PLOT_HEIGHT)
    await expect(canvas.queryByText("Couldn’t load this data")).not.toBeInTheDocument()
  },
})

export const Empty = meta.story({
  args: { series: SERIES.map(withoutData) },
})

export const CustomEmpty = meta.story({
  args: {
    series: SERIES.map(item => (item.id === "visitors" ? withoutData(item) : item)),
    empty: (
      <EmptyState
        title="No visitors yet"
        description="Add the script to your site to start counting."
      />
    ),
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const height = canvasElement.offsetHeight
    const largeTextHeight = measureWithLargeText(() => canvasElement.offsetHeight)
    await userEvent.click(canvas.getByRole("button", { name: /^Pageviews/ }))
    await canvas.findByLabelText("Pageviews", {}, PLOT_WAIT)
    await expect(canvasElement.offsetHeight).toBe(height)
    await expect(measureWithLargeText(() => canvasElement.offsetHeight)).toBe(largeTextHeight)
    await userEvent.click(canvas.getByRole("button", { name: /^Visitors/ }))
    await expect(canvas.getByText("No visitors yet")).toBeVisible()
    await expect(canvasElement.offsetHeight).toBe(height)
  },
})

export const EmptyWithAction = Empty.extend({
  args: {
    empty: (
      <>
        <Heading size="h6" as="h3">
          No visitors yet
        </Heading>
        <Button className="mt-3" variant="secondary" size="sm">
          View setup instructions
        </Button>
      </>
    ),
  },
  play: async ({ canvas }) => {
    const heading = canvas.getByRole("heading", { name: "No visitors yet" })
    const action = canvas.getByRole("button", { name: "View setup instructions" })
    const gap = measureWithLargeText(
      () => action.getBoundingClientRect().top - heading.getBoundingClientRect().bottom,
    )
    await expect(gap).toBeGreaterThanOrEqual(0)
  },
})

export const ChartError = meta.type<{ args: { onRetry: () => void } }>().story({
  args: { ...Empty.input.args, onRetry: fn() },
  render: ({ onRetry, ...args }) => (
    <PerformanceCard {...args} error={<ErrorState onRetry={onRetry} />} />
  ),
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }))
    await expect(args.onRetry).toHaveBeenCalledOnce()
  },
})

/** Missing figures should never read as zero. */
export const StripError = meta.type<{ args: { onRetry: () => void } }>().story({
  args: { onRetry: fn() },
  render: ({ onRetry, ...args }) => (
    <PerformanceCard {...args} stripError={{ title: "Couldn’t load the figures", onRetry }} />
  ),
})

export const Phone = meta.story({ globals: { viewport: { value: "mobile1", isRotated: false } } })
