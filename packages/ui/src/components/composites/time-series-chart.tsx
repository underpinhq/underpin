"use client"

import { Component, type ReactNode, lazy, Suspense, useEffect, useState } from "react"
import { plotHeightClass, plotPlaceholderClasses } from "../../lib/time-series-layout"
import type { TimeSeriesChartProps } from "../../lib/time-series-plot"
import { cn } from "../../lib/variants"
import { Skeleton } from "../primitives/skeleton"
import { ErrorState } from "./error-state"

export type { TimeSeriesChartProps } from "../../lib/time-series-plot"
export type { TimeSeriesNote, TimeSeriesPoint, TimeSeriesSeries } from "../../lib/time-series"

function importPlot() {
  return import("../../lib/time-series-plot")
}

let chartModule: ReturnType<typeof importPlot> | undefined
let loadedPlot: Awaited<ReturnType<typeof importPlot>>["TimeSeriesPlot"] | undefined

/** Preloads the chart code. Concurrent calls share one request. */
export function loadTimeSeriesChart() {
  chartModule ??= importPlot().then(
    module => {
      loadedPlot = module.TimeSeriesPlot
      return module
    },
    (error: unknown) => {
      chartModule = undefined
      throw error
    },
  )
  return chartModule
}

function createLazyPlot() {
  return lazy(async () => ({ default: (await loadTimeSeriesChart()).TimeSeriesPlot }))
}

let lazyPlot = createLazyPlot()

export interface TimeSeriesChartSkeletonProps {
  className?: string
}

/** Reserves the chart’s height and starts loading its code while data arrives. */
export function TimeSeriesChartSkeleton({ className }: TimeSeriesChartSkeletonProps) {
  useEffect(() => void loadTimeSeriesChart(), [])

  return <Skeleton className={cn(plotHeightClass, "w-full", className)} />
}

interface ChartBoundaryProps {
  children: ReactNode
  onRetry: () => void
}

interface ChartBoundaryState {
  failed: boolean
}

class ChartBoundary extends Component<ChartBoundaryProps, ChartBoundaryState> {
  state: ChartBoundaryState = { failed: false }

  static getDerivedStateFromError(): ChartBoundaryState {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <div className={plotPlaceholderClasses}>
        <ErrorState
          title="Couldn’t load the chart"
          onRetry={() => {
            this.props.onRetry()
            this.setState({ failed: false })
          }}
        />
      </div>
    )
  }
}

/** Plots values over time. The chart loads on demand and offers a retry if loading fails. */
export function TimeSeriesChart(props: TimeSeriesChartProps) {
  // A lazy component suspends on its first render even when its module has loaded, and React
  // then holds the skeleton for 300 ms.
  const [Plot, setPlot] = useState(() => loadedPlot ?? lazyPlot)

  return (
    <ChartBoundary
      onRetry={() => {
        // A failed lazy import stays cached, so replace it once for all charts.
        if (lazyPlot === Plot) lazyPlot = createLazyPlot()
        setPlot(() => loadedPlot ?? lazyPlot)
      }}
    >
      <Suspense fallback={<TimeSeriesChartSkeleton />}>
        <Plot {...props} />
      </Suspense>
    </ChartBoundary>
  )
}
