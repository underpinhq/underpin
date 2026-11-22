import type { ComponentProps, ReactNode } from "react"
import { cn } from "../lib/variants"
import { Card, CardPanel } from "./card"
import { EmptyState } from "./empty-state"
import {
  TimeSeriesChart,
  type TimeSeriesChartProps,
  TimeSeriesChartSkeleton,
} from "./time-series-chart"

export interface PerformanceCardProps extends Omit<ComponentProps<"div">, "children"> {
  /**
   * A row above the strip: the card's title, and the range control the page owns, such as a
   * `CardHeader` with a `RangePicker` in its `actions`.
   */
  header?: ReactNode
  /**
   * The figures, a `StatStrip variant="track"` across the top of the card. The selected item
   * names the series `chart` draws, so the strip and the chart change together.
   */
  strip: ReactNode
  /** The selected series. While it is loading, leave it out or set `isLoading`. */
  chart?: TimeSeriesChartProps
  /** Draws the chart's skeleton, which also starts loading the chart's code. */
  isLoading?: boolean
  /**
   * The card is showing an earlier range's data while the next one loads: the chart dims after
   * a moment, so a quick load never flickers.
   */
  isPlaceholder?: boolean
  /**
   * What the card shows in place of a chart that failed to load, such as an error state with a
   * retry. Shown only while there is no data to draw: a failed refetch keeps the series
   * already on screen.
   */
  error?: ReactNode
  /** What the card shows for a range with no data; "No data in this range" by default. */
  empty?: ReactNode
  /** A muted line under the chart, at its end: what the figures above leave out. */
  footnote?: ReactNode
  /** The plot's inset, for a card whose strip does not use the cells' own padding. */
  plotClassName?: string
}

/**
 * The stats card of a dashboard: a strip of figures whose selected one is both the chart's
 * title and the series drawn under it, in one card. The page owns the selection and the range;
 * the card draws the loading, error, empty and earlier-data states of the chart in one place.
 */
export function PerformanceCard({
  header,
  strip,
  chart,
  isLoading,
  isPlaceholder,
  error,
  empty,
  footnote,
  plotClassName,
  ...props
}: PerformanceCardProps) {
  const isEmpty = !chart?.data.length

  return (
    <Card {...props}>
      {header}

      {/* The strip is a full-bleed band across the card; the panel under it draws the hairline
          that closes the band, and insets the plot to the cells' own padding. */}
      {strip}

      <CardPanel
        size="none"
        className={cn("flex flex-col px-3 pt-3 pb-2 md:px-5 md:pt-4 md:pb-3", plotClassName)}
      >
        {error && isEmpty ? (
          // Ahead of the skeleton: a first load that failed has no chart, so the skeleton would
          // win and pulse forever with no message and no way to retry.
          <div className="flex h-64 items-center justify-center">{error}</div>
        ) : isLoading || !chart ? (
          <TimeSeriesChartSkeleton />
        ) : isEmpty ? (
          (empty ?? <EmptyState title="No data in this range" className="h-64 justify-center" />)
        ) : (
          <TimeSeriesChart
            {...chart}
            // The delay keeps a load that answers within it from dimming at all.
            className={cn(
              isPlaceholder
                ? "opacity-50 transition-opacity delay-200 duration-300"
                : "transition-none",
              chart.className,
            )}
          />
        )}

        {footnote && <p className="mt-1 text-right text-ink-muted text-xs">{footnote}</p>}
      </CardPanel>
    </Card>
  )
}
