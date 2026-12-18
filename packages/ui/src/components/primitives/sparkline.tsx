"use client"

import { area, curveMonotoneX, line } from "d3-shape"
import { type ComponentProps, useId } from "react"
import { AREA_FADE } from "../../lib/time-series"
import { cn } from "../../lib/variants"

export type SparklineProps = Omit<ComponentProps<"div">, "children"> & {
  data: number[]
  /** Defaults to the first chart colour. */
  color?: string
  strokeWidth?: number
  /** Animate the line on entry. Off by default. */
  animated?: boolean
}

const WIDTH = 100
const HEIGHT = 32
// Leave room for the stroke at the extremes.
const INSET = 1

interface Plotted {
  x: number
  y: number
}

const AREA = area<Plotted>()
  .x(point => point.x)
  .y0(HEIGHT)
  .y1(point => point.y)
  .curve(curveMonotoneX)
const LINE = line<Plotted>()
  .x(point => point.x)
  .y(point => point.y)
  .curve(curveMonotoneX)

/**
 * Shows a trend without axes or tooltips. Include the figures alongside the chart for screen
 * readers.
 */
export function Sparkline({
  data,
  color = "var(--color-chart-1)",
  strokeWidth = 1.5,
  animated = false,
  className,
  ...props
}: SparklineProps) {
  const gradientId = useId()
  const max = Math.max(...data, 0)
  const last = Math.max(data.length - 1, 1)
  const plotted = data.map((value, index) => ({
    x: (index / last) * WIDTH,
    // `||`: an all-zero series still draws its baseline at the bottom, not mid-box.
    // oxlint-disable-next-line typescript/prefer-nullish-coalescing
    y: HEIGHT - INSET - (value / (max || 1)) * (HEIGHT - INSET * 2),
  }))

  return (
    <div aria-hidden className={cn("pointer-events-none h-16 w-full", className)} {...props}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className={cn(
          "size-full overflow-visible",
          animated && "animate-wipe-in motion-reduce:animate-none",
        )}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            {AREA_FADE.map(stop => (
              <stop
                key={stop.offset}
                offset={stop.offset}
                stopColor={color}
                stopOpacity={stop.opacity}
              />
            ))}
          </linearGradient>
        </defs>
        <path d={AREA(plotted) ?? undefined} fill={`url(#${gradientId})`} />
        <path
          d={LINE(plotted) ?? undefined}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  )
}
