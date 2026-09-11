"use client"

import { type ComponentProps, useEffect, useId, useRef, useState } from "react"
import { Area, Bar, CartesianGrid, ComposedChart, XAxis, YAxis } from "recharts"
import { ANIMATION_DURATION, ANIMATION_EASING, useReducedMotion } from "../lib/animation"
import { cn } from "../lib/variants"
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart"

export interface TimeSeriesPoint {
  date: Date
  value: number
  /**
   * The same bucket in a compared period, drawn as a dashed, unfilled line.
   */
  previous?: number
  /**
   * An optional second series drawn as bars behind the line, on its own left-hand axis
   * (a different unit, e.g. revenue against a traffic line). Shown when any point is above zero.
   */
  bar?: number
}

const DEFAULT_COLOR = "var(--color-chart-1)"
const BAR_COLOR = "var(--color-chart-2)"
const AXIS_WIDTH = 40

// Built once: constructing Intl formatters is the expensive part, formatting is cheap.
const compactNumber = new Intl.NumberFormat(undefined, { notation: "compact" })
const wholeNumber = new Intl.NumberFormat(undefined)
const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" })
const longDate = new Intl.DateTimeFormat(undefined, {
  month: "long",
  day: "numeric",
  year: "numeric",
})

/** Plainest tick steps, tried first: one of these times a power of ten. */
const PLAIN_STEPS = [1, 2, 5, 10]

/** Finer steps, for the ranges no plain step fits without leaving the plot half empty. */
const FINE_STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]

/** The smallest step on `ladder` that fits `raw`; a whole-number series never gets a fractional one. */
function roundStep(raw: number, ladder: number[], integer: boolean): number {
  const power = 10 ** Math.floor(Math.log10(raw))
  return (
    ladder
      .map(unit => unit * power)
      .find(unit => unit >= raw && (!integer || Number.isInteger(unit))) ?? raw
  )
}

interface Scale {
  top: number
  ticks: number[]
}

/** The candidate with the fewest lines. */
function sparsest(scales: Scale[]): number[] {
  return scales.reduce((a, b) => (a.ticks.length <= b.ticks.length ? a : b)).ticks
}

function ticksOf(step: number, count: number): number[] {
  // toPrecision kills the float dust a 0.1 step leaves behind (0.30000000000000004)
  return Array.from({ length: count + 1 }, (_, i) => Number((step * i).toPrecision(12)))
}

/**
 * Grid lines from 0 up past `max`, all on round numbers: the densest of `counts` that the data
 * still fills three quarters of, so a quiet chart gets a short axis ("0, 1, 2") instead of four
 * lines of padding, and an empty one is a plain 0–1. A plain step (1, 2, 5) beats a denser
 * axis on a finer one, and ticks that would render the same label are ruled out — a currency
 * axis over a few cents otherwise reads "$0.01, $0.01".
 */
export function niceTicks(
  max: number,
  {
    counts = [1, 2, 3],
    integer = false,
    format,
  }: { counts?: number[]; integer?: boolean; format?: (value: number) => string } = {},
): number[] {
  if (!(max > 0)) return [0, 1]

  const dense = [...counts].sort((a, b) => b - a)
  const scales = [PLAIN_STEPS, FINE_STEPS].flatMap(ladder =>
    dense.map(count => {
      const step = roundStep(max / count, ladder, integer)
      return { top: step * count, ticks: ticksOf(step, count) }
    }),
  )

  const readable = scales.filter(
    scale => !format || new Set(scale.ticks.map(format)).size === scale.ticks.length,
  )
  // No scale can tell its labels apart (a sub-cent money axis, a sub-second duration): the
  // fewest lines repeat themselves least, whatever they do to the fill.
  if (!readable.length) return sparsest(scales)

  return readable.find(scale => max >= scale.top * 0.75)?.ticks ?? sparsest(readable)
}

/**
 * Room for one date label. Ticks are thinned to what the plot can hold at this pitch, so a
 * week shows every day on a wide card and a 180-day range still reads on a narrow one.
 */
const TICK_PITCH = 80

/**
 * Tick instants on a time axis: every nth bucket from the first, with the smallest whole n
 * that fits `count` labels. Ticks land on real buckets and the gaps are equal, so the labels
 * step by a constant amount ("2 AM, 4 AM, 6 AM") instead of drifting between 1 and 2. The
 * tail bucket is dropped when it doesn't fall on the step rather than crowding the last gap.
 */
function pickTicks(times: number[], count: number): number[] {
  const n = times.length
  if (n <= count) return times
  const step = Math.ceil((n - 1) / (count - 1))
  return times.filter((_, i) => i % step === 0)
}

/**
 * Value tick as a plain `<text>`. Recharts' own tick wraps to a second line once the label is
 * wider than the axis column, which a duration axis ("1m 20s") regularly is; this one stays on
 * one line and overflows into the card's padding instead.
 */
function ValueTick({
  x,
  y,
  payload,
  format,
  anchor = "start",
}: {
  x?: number
  y?: number
  payload?: { value: number }
  format: (value: number) => string
  // "start" spills the right axis into the card's right padding; "end" does the same on
  // the left for a secondary (bar) axis.
  anchor?: "start" | "end"
}) {
  return (
    <text
      x={x}
      y={y}
      dominantBaseline="central"
      textAnchor={anchor}
      className="fill-muted-foreground text-[0.6875rem] tracking-tighter"
    >
      {format(payload?.value ?? 0)}
    </text>
  )
}

/**
 * Date tick that keeps the first label inside the plot's left edge and the last inside its
 * right edge, so nothing spills into the card padding or under the value axis.
 */
function EdgeTick({
  x,
  y,
  payload,
  labels,
  first,
  last,
}: {
  x?: number
  y?: number
  payload?: { value: number }
  labels: Map<number, string>
  first: number
  last: number
}) {
  const time = payload?.value ?? -1
  const anchor = time === first ? "start" : time === last ? "end" : "middle"

  return (
    <text
      x={x}
      y={y}
      dy={12}
      textAnchor={anchor}
      className="fill-muted-foreground text-[0.6875rem]"
    >
      {labels.get(time)}
    </text>
  )
}

export type TimeSeriesChartProps = Omit<ComponentProps<"div">, "children"> & {
  data: TimeSeriesPoint[]
  /**
   * The series name, shown in the tooltip.
   */
  label: string
  /**
   * Series colour; one of the `--color-chart-*` tokens.
   */
  color?: string
  /**
   * Value-axis tick: compact by default ("5.9K").
   */
  formatTick?: (value: number) => string
  /**
   * Tooltip value: grouped by default ("5,912").
   */
  formatValue?: (value: number) => string
  /**
   * Date-axis tick: short by default ("Sep 6").
   */
  formatDate?: (date: Date) => string
  /**
   * Tooltip heading: long by default ("September 6, 2026").
   */
  formatTooltipDate?: (date: Date) => string
  /**
   * A fixed scale (a rate pinned to `[0, 100]`) instead of a rounded top over the data.
   */
  domain?: [number, number]
  /**
   * Explicit grid lines; by default round values over the data (or four equal intervals
   * across an explicit `domain`).
   */
  ticks?: number[]
  /**
   * Line shape: a smooth curve through the points by default, or straight segments between
   * them (`"linear"`) so each bucket reads as a corner.
   */
  curve?: "smooth" | "linear"
  /**
   * The bar series' name (tooltip and legend); shown when any point carries a `bar`.
   */
  barLabel?: string
  /**
   * Bar colour; one of the `--color-chart-*` tokens.
   */
  barColor?: string
  /**
   * Bar-axis tick, on the left; compact by default.
   */
  formatBarTick?: (value: number) => string
  /**
   * Bar tooltip value; grouped by default.
   */
  formatBarValue?: (value: number) => string
}

/**
 * The single time series: a smooth gradient area with a right-hand value axis on round grid
 * lines and evenly spaced date ticks along the bottom. A compared period draws as a dashed
 * line in the same hue.
 */
export function TimeSeriesChart({
  data,
  label,
  color = DEFAULT_COLOR,
  formatTick = value => compactNumber.format(value),
  formatValue = value => wholeNumber.format(value),
  formatDate = date => shortDate.format(date),
  formatTooltipDate = date => longDate.format(date),
  domain,
  ticks,
  curve = "smooth",
  barLabel = "",
  barColor = BAR_COLOR,
  formatBarTick = value => compactNumber.format(value),
  formatBarValue = value => wholeNumber.format(value),
  className,
  ...props
}: TimeSeriesChartProps) {
  const type = curve === "smooth" ? "monotone" : "linear"
  const gradientId = `fill-${useId().replace(/:/g, "")}`
  const compared = data.some(point => point.previous !== undefined)
  const hasBars = data.some(point => (point.bar ?? 0) > 0)
  const reducedMotion = useReducedMotion()

  // The plot's width decides how many date labels fit; measured, since the chart fills
  // whatever card it sits in.
  const [width, setWidth] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    // Seed from layout so the first paint already has the right tick count
    setWidth(element.clientWidth)
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const tickCount = Math.max(2, Math.floor((width - AXIS_WIDTH) / TICK_PITCH))
  const config = {
    value: { label, color },
    previous: { label: `${label} (previous)` },
    ...(hasBars && { bar: { label: barLabel, color: barColor } }),
  } satisfies ChartConfig

  // A numeric time axis, so buckets sit at their true positions and the ticks picked from
  // them come out evenly spaced whatever the bucket size.
  const points = data.map(point => ({ ...point, time: point.date.getTime() }))
  const times = points.map(point => point.time)
  const first = times[0] ?? 0
  const last = times[times.length - 1] ?? first
  const xTicks = pickTicks(times, Math.min(tickCount, points.length))
  const byTime = new Map(points.map(point => [point.time, point.date]))
  const labels = new Map(xTicks.map(tick => [tick, formatDate(byTime.get(tick) ?? new Date(tick))]))

  // Grid, axis labels and the area's baseline: as many round lines as the data earns, at most
  // four. A fixed domain keeps its full scale and splits into four.
  const values = data.flatMap(point => [
    point.value,
    ...(point.previous === undefined ? [] : [point.previous]),
  ])
  const max = Math.max(...values, 0)
  const yTicks =
    ticks ??
    (domain
      ? [0, 1, 2, 3].map(i => domain[0] + ((domain[1] - domain[0]) * i) / 3)
      : niceTicks(max, { integer: values.every(Number.isInteger), format: formatTick }))
  const [low, top] = domain ?? [0, yTicks[yTicks.length - 1] ?? 1]

  // The bar series rides its own left axis, on as many intervals as the value axis so both sets
  // of labels sit on the same grid lines. Its top is scaled to twice the tallest bar so the bars
  // fill about half the plot and read as a backdrop under the line, rather than towering over it.
  const bars = data.map(point => point.bar ?? 0)
  const barMax = Math.max(...bars, 0)
  const barTicks = niceTicks(barMax * 2, {
    counts: [Math.max(1, yTicks.length - 1)],
    integer: bars.every(Number.isInteger),
    format: formatBarTick,
  })
  const barTop = barTicks[barTicks.length - 1] ?? 1

  return (
    <div ref={ref} className={cn("flex flex-col", className)} {...props}>
      {/* The plot runs to the SVG's edges (no side margins), so the active dot on the first
          point and the widest right-axis label would be clipped by the SVG box; let it
          overflow into the card's padding instead. */}
      <ChartContainer
        config={config}
        className="aspect-auto h-64 w-full [&_.recharts-surface]:overflow-visible"
      >
        <ComposedChart
          data={points}
          accessibilityLayer={false}
          margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.25} />
              <stop offset="95%" stopColor={color} stopOpacity={0.01} />
            </linearGradient>
          </defs>

          <YAxis
            yAxisId="value"
            orientation="right"
            ticks={yTicks}
            domain={[low, top]}
            width={AXIS_WIDTH}
            axisLine={false}
            tickLine={false}
            tickSize={0}
            tickMargin={8}
            tick={<ValueTick format={formatTick} />}
          />

          {hasBars && (
            <YAxis
              yAxisId="bar"
              orientation="left"
              ticks={barTicks}
              domain={[0, barTop]}
              width={AXIS_WIDTH}
              axisLine={false}
              tickLine={false}
              tickSize={0}
              tickMargin={8}
              tick={<ValueTick format={formatBarTick} anchor="end" />}
            />
          )}

          <XAxis
            dataKey="time"
            type="number"
            scale="time"
            domain={[first, last]}
            ticks={xTicks}
            interval={0}
            // Inset the ends when bars are on, so an edge bar clears the axis labels it would
            // otherwise sit under (the value axis on the right, the bar axis on the left).
            padding={hasBars ? { left: 16, right: 16 } : undefined}
            axisLine={false}
            tickLine={false}
            tickMargin={4}
            minTickGap={0}
            tick={<EdgeTick labels={labels} first={first} last={last} />}
          />

          <CartesianGrid
            yAxisId="value"
            vertical={false}
            strokeDasharray="3 3"
            className="stroke-border/75"
          />

          <ChartTooltip
            isAnimationActive={false}
            cursor={{ className: "stroke-border" }}
            // The current period reads first, whatever the draw order
            itemSorter={item => (item.dataKey === "value" ? 0 : 1)}
            // recharts hands its own `content` down; it collides with the div attribute
            content={contentProps => (
              <ChartTooltipContent
                {...contentProps}
                content={undefined}
                formatter={(value, name, item) => (
                  <>
                    <span className="flex-1 text-muted-foreground">{name}</span>
                    <span className="font-medium tabular-nums">
                      {(item?.dataKey === "bar" ? formatBarValue : formatValue)(Number(value))}
                    </span>
                  </>
                )}
                labelFormatter={(_label, payload) => {
                  const date = payload?.[0]?.payload?.date
                  return date instanceof Date ? formatTooltipDate(date) : ""
                }}
              />
            )}
          />

          {hasBars && (
            <Bar
              yAxisId="bar"
              dataKey="bar"
              name={barLabel}
              fill={barColor}
              fillOpacity={0.9}
              radius={[2, 2, 0, 0]}
              maxBarSize={24}
              isAnimationActive={!reducedMotion}
              animationDuration={ANIMATION_DURATION}
              animationEasing={ANIMATION_EASING}
            />
          )}

          {compared && (
            <Area
              yAxisId="value"
              dataKey="previous"
              name={config.previous.label}
              type={type}
              stroke={color}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              strokeOpacity={0.5}
              fill="none"
              dot={false}
              isAnimationActive={!reducedMotion}
              animationDuration={ANIMATION_DURATION}
              animationEasing={ANIMATION_EASING}
            />
          )}

          <Area
            yAxisId="value"
            dataKey="value"
            name={label}
            type={type}
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            dot={false}
            isAnimationActive={!reducedMotion}
            animationDuration={ANIMATION_DURATION}
            animationEasing={ANIMATION_EASING}
          />
        </ComposedChart>
      </ChartContainer>
    </div>
  )
}
