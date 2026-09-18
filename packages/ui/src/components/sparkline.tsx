"use client"

import { type ComponentProps, useId } from "react"
import { Area, AreaChart, ResponsiveContainer, YAxis } from "recharts"
import { ANIMATION_DURATION, ANIMATION_EASING, useReducedMotion } from "../lib/animation"
import { cn } from "../lib/variants"

export interface SparklinePoint {
  date: Date
  value: number
}

export type SparklineProps = Omit<ComponentProps<"div">, "children"> & {
  data: SparklinePoint[]
  /**
   * Series colour; one of the `--color-chart-*` tokens.
   */
  color?: string
  /**
   * Line weight in px.
   */
  strokeWidth?: number
}

/**
 * A trend at a glance: the smooth gradient area of `TimeSeriesChart` with no axes, grid,
 * tooltip or hover, filling whatever box it is given. Purely a picture, so it takes no
 * pointer events and whatever sits under it stays clickable.
 */
export function Sparkline({
  data,
  color = "var(--color-chart-1)",
  strokeWidth = 1.5,
  className,
  ...props
}: SparklineProps) {
  const gradientId = `fill-${useId().replace(/:/g, "")}`
  const reducedMotion = useReducedMotion()
  const max = Math.max(...data.map(point => point.value), 0)
  // The line is centred on its path, so a zero at the bottom edge would lose half its stroke
  // to whatever clips the chart. Keep that half inside; the sides run to the edge.
  const inset = strokeWidth / 2

  return (
    <div
      // Decorative: the figures it sketches are printed beside it.
      aria-hidden
      className={cn(
        "pointer-events-none h-16 w-full [&_.recharts-surface]:overflow-visible",
        className,
      )}
      {...props}
    >
      <ResponsiveContainer>
        <AreaChart
          data={data}
          accessibilityLayer={false}
          margin={{ top: 2, right: 0, bottom: inset, left: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.25} />
              <stop offset="95%" stopColor={color} stopOpacity={0.01} />
            </linearGradient>
          </defs>

          {/* An all-zero series still draws its baseline at the bottom rather than mid-box */}
          <YAxis hide domain={[0, max || 1]} />

          <Area
            dataKey="value"
            type="monotone"
            stroke={color}
            strokeWidth={strokeWidth}
            fill={`url(#${gradientId})`}
            dot={false}
            activeDot={false}
            isAnimationActive={!reducedMotion}
            animationDuration={ANIMATION_DURATION}
            animationEasing={ANIMATION_EASING}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
