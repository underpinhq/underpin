"use client"

import { lazy, Suspense, useEffect } from "react"
import type { TimeSeriesChartProps } from "../lib/time-series-plot"
import { cn } from "../lib/variants"
import { Skeleton } from "./skeleton"

export type { TimeSeriesChartProps } from "../lib/time-series-plot"
export type { TimeSeriesNote, TimeSeriesPoint, TimeSeriesSeries } from "../lib/time-series"

/**
 * Starts loading the chart's code, so a route can have it ready before its page renders. The
 * module is fetched once: every later call answers the same promise.
 */
export function loadTimeSeriesChart() {
  return import("../lib/time-series-plot")
}

const LazyPlot = lazy(async () => ({ default: (await loadTimeSeriesChart()).TimeSeriesPlot }))

export interface TimeSeriesChartSkeletonProps {
  className?: string
}

/**
 * The chart's place while its data or its code loads, at the plot's height. It starts loading
 * the chart's code as it mounts, so the code arrives alongside the data rather than after it.
 */
export function TimeSeriesChartSkeleton({ className }: TimeSeriesChartSkeletonProps) {
  useEffect(() => void loadTimeSeriesChart(), [])

  return <Skeleton className={cn("h-64 w-full", className)} />
}

/**
 * The time series chart. The chart library is among the largest modules an app ships, so this
 * entry loads it on demand: a page that imports the chart paints around it first, and the chart
 * draws in its skeleton's place once its code arrives. Import it directly; no lazy wrapper is
 * needed in the app.
 */
export function TimeSeriesChart(props: TimeSeriesChartProps) {
  return (
    <Suspense fallback={<TimeSeriesChartSkeleton />}>
      <LazyPlot {...props} />
    </Suspense>
  )
}
