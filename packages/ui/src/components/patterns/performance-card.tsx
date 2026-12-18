"use client"

import { type ComponentProps, type ReactNode, useState } from "react"
import { plotPlaceholderClasses } from "../../lib/time-series-layout"
import { cn } from "../../lib/variants"
import { ErrorState, type ErrorStateProps } from "../composites/error-state"
import { StatStrip, StatStripItem } from "../composites/stat-strip"
import {
  TimeSeriesChart,
  type TimeSeriesChartProps,
  TimeSeriesChartSkeleton,
} from "../composites/time-series-chart"
import { Card, CardPanel } from "../primitives/card"
import { EmptyState } from "../primitives/empty-state"
import type { NumberFormat } from "../primitives/formatted-number"
import { Tooltip } from "../primitives/tooltip"

export interface PerformanceSeries {
  /** Identifies the series in `value` and `onValueChange`. */
  id: string
  label: string
  /** Accessible name when the visible label is abbreviated. */
  name?: string
  /** Numbers and strings pass through `format`. Other nodes render unchanged. */
  value: ReactNode
  format?: NumberFormat
  hint?: ReactNode
  /** Keep `hint` set while hiding it so the text remains during the transition. */
  hintHidden?: boolean
  /** Describes the figure on hover and to screen readers. */
  tooltip?: ReactNode
  trend?: ReactNode
  /** Omit for a figure that cannot be selected. */
  chart?: TimeSeriesChartProps
  /** Applies to this figure in the strip. */
  className?: string
}

export interface PerformanceCardProps extends Omit<ComponentProps<"div">, "children" | "onChange"> {
  /** Appears above the figures, for example a title and range picker. */
  header?: ReactNode
  series: PerformanceSeries[]
  /** Controls selection by series ID. */
  value?: string
  /** Defaults to the first series with a chart. */
  defaultValue?: string
  onValueChange?: (id: string) => void
  /** Shows loading placeholders and preloads the chart. */
  isLoading?: boolean
  /** Controls loading for the figures separately. Defaults to `isLoading`. */
  isStripLoading?: boolean
  /** Dims the previous range's chart after a short delay while the new range loads. */
  isPlaceholder?: boolean
  /** Replaces a failed chart only when no data is available. */
  error?: ReactNode
  /** Replaces the figures with an error. Omit if a failed refresh leaves usable data. */
  stripError?: Pick<ErrorStateProps, "title" | "description" | "retryLabel" | "onRetry">
  /** The card centers this content at the plot height. Defaults to "No data in this range". */
  empty?: ReactNode
  footnote?: ReactNode
  /** Adjusts the chart inset to match custom figure padding. */
  plotClassName?: string
  children?: ReactNode
}

interface SeriesStripProps {
  series: PerformanceSeries[]
  selected?: string
  isLoading?: boolean
  onSelect: (id: string) => void
}

function SeriesStrip({ series, selected, isLoading, onSelect }: SeriesStripProps) {
  const isPickable = series.filter(item => item.chart).length > 1
  const isMarked = series.length > 1

  return (
    // Five or more figures need a wider breakpoint to fit on one row.
    <StatStrip variant="track" row={series.length > 4 ? "wide" : "lg"}>
      {series.map(item => {
        const pickable = isPickable && !!item.chart

        return (
          // Wrap the item so the tooltip's children cannot replace its label and figure.
          <Tooltip key={item.id} tooltip={item.tooltip} side="bottom">
            <StatStripItem
              label={item.label}
              name={item.name}
              value={item.value}
              format={item.format}
              hint={item.hint}
              hintHidden={item.hintHidden}
              description={item.tooltip}
              trend={item.trend}
              loading={isLoading}
              selected={isMarked && item.id === selected}
              onSelect={pickable ? () => onSelect(item.id) : undefined}
              className={item.className}
            />
          </Tooltip>
        )
      })}
    </StatStrip>
  )
}

/**
 * Pairs summary figures with a chart. When multiple figures have charts, select a figure to switch
 * the chart.
 */
export function PerformanceCard({
  header,
  isLoading,
  isStripLoading = isLoading,
  isPlaceholder,
  error,
  stripError,
  empty,
  footnote,
  plotClassName,
  children,
  series,
  value,
  defaultValue,
  onValueChange,
  ...props
}: PerformanceCardProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue)
  // Fall back to the first chart if the selected series disappears or loses its chart.
  const charted = series.filter(item => item.chart)
  const requested = value ?? uncontrolled
  const selected = charted.find(item => item.id === requested) ?? charted[0]
  const chart = selected?.chart
  const isEmpty = !chart?.data.length

  function select(id: string) {
    setUncontrolled(id)
    onValueChange?.(id)
  }

  return (
    <Card {...props}>
      {header}

      {stripError ? (
        <ErrorState {...stripError} />
      ) : (
        <SeriesStrip
          series={series}
          selected={selected?.id}
          isLoading={isStripLoading}
          onSelect={select}
        />
      )}

      <CardPanel
        size="none"
        aria-busy={!!isLoading || !!isPlaceholder || undefined}
        className={cn("flex flex-col px-3 pt-3 pb-2 md:px-5 md:pt-4 md:pb-3", plotClassName)}
      >
        {error && isEmpty ? (
          // Show initial errors before the loading state so a failed load cannot leave a skeleton.
          <div className={plotPlaceholderClasses}>{error}</div>
        ) : isLoading ? (
          <TimeSeriesChartSkeleton />
        ) : isEmpty ? (
          <div className={cn(plotPlaceholderClasses, "flex-col")}>
            {empty ?? <EmptyState title="No data in this range" />}
          </div>
        ) : (
          <TimeSeriesChart
            {...chart}
            // Delay dimming to avoid flicker on fast requests.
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

      {children}
    </Card>
  )
}
