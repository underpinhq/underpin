"use client"

import { type ComponentProps, type CSSProperties, useDeferredValue, useId, useState } from "react"
import {
  Area,
  Bar,
  type BarShapeProps,
  CartesianGrid,
  ComposedChart,
  Rectangle,
  ReferenceDot,
  XAxis,
  YAxis,
} from "recharts"
import { ANIMATION_DURATION, ANIMATION_EASING, useReducedMotion } from "../lib/animation"
import { tickLabelClasses, tooltipLabelClasses, tooltipRuleClasses } from "../lib/classes"
import { useElementWidth } from "../lib/media"
import {
  bucketNotes,
  domainTicks,
  niceTicks,
  pickTicks,
  seriesTotal,
  type TimeSeriesNote,
  type TimeSeriesPoint,
  type TimeSeriesSeries,
} from "../lib/time-series"
import { cn } from "../lib/variants"
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart"

export type { TimeSeriesNote, TimeSeriesPoint, TimeSeriesSeries } from "../lib/time-series"

const DEFAULT_COLOR = "var(--color-chart-1)"
const BAR_COLOR = "var(--color-chart-2)"
// Neither the line's hue nor the bars': a note is a third thing on the chart.
const NOTE_COLOR = "var(--color-chart-3)"
/** Multi-series lines, in series order; a fourth series wraps back to the first hue. */
const SERIES_COLORS = ["var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)"]
const AXIS_WIDTH = 40

/**
 * The flat key a series' figures ride under on the chart's rows. Not `values.<key>`: recharts
 * reads a dotted key as a path, so a series key with a dot in it would resolve to nothing.
 */
function seriesDataKey(key: string) {
  return `series:${key}`
}

// Built once: constructing Intl formatters is the expensive part, formatting is cheap.
const compactNumber = new Intl.NumberFormat(undefined, { notation: "compact" })
const wholeNumber = new Intl.NumberFormat(undefined)
const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" })
const longDate = new Intl.DateTimeFormat(undefined, {
  month: "long",
  day: "numeric",
  year: "numeric",
})

/**
 * Room for one date label. Ticks are thinned to what the plot can hold at this pitch, so a
 * week shows every day on a wide card and a 180-day range still reads on a narrow one.
 */
const TICK_PITCH = 80

interface ValueTickProps {
  x?: number
  y?: number
  payload?: { value: number }
  format: (value: number) => string
  /** "start" spills the right axis into the card's right padding; "end" the left, for the bar axis. */
  anchor?: "start" | "end"
}

/**
 * Value tick as a plain `<text>`. Recharts' own tick wraps to a second line once the label is
 * wider than the axis column, which a duration axis ("1m 20s") regularly is; this one stays on
 * one line and overflows into the card's padding instead.
 */
function ValueTick({ x: tickX, y: tickY, payload, format, anchor = "start" }: ValueTickProps) {
  return (
    <text
      x={tickX}
      y={tickY}
      dominantBaseline="central"
      textAnchor={anchor}
      className={cn("fill-muted-foreground tracking-tighter tabular-nums", tickLabelClasses)}
    >
      {format(payload?.value ?? 0)}
    </text>
  )
}

interface EdgeTickProps {
  x?: number
  y?: number
  payload?: { value: number }
  labels: Map<number, string>
  first: number
  last: number
}

/**
 * Date tick that keeps the first label inside the plot's left edge and the last inside its
 * right edge, so nothing spills into the card padding or under the value axis.
 */
function EdgeTick({ x: tickX, y: tickY, payload, labels, first, last }: EdgeTickProps) {
  const time = payload?.value ?? -1
  const anchor = time === first ? "start" : time === last ? "end" : "middle"

  return (
    <text
      x={tickX}
      y={tickY}
      dy={12}
      textAnchor={anchor}
      className={cn("fill-muted-foreground", tickLabelClasses)}
    >
      {labels.get(time)}
    </text>
  )
}

/** Notes listed in one tooltip before the rest are summed up. */
const TOOLTIP_NOTES = 2

interface EyebrowProps {
  parts: (string | false | undefined)[]
}

/** The small line over a note's text: whichever of author and day apply, or nothing at all. */
function Eyebrow({ parts }: EyebrowProps) {
  const shown = parts.filter(Boolean)
  if (!shown.length) return null
  return (
    <div className={cn(tooltipLabelClasses, "truncate text-[0.6875rem]")}>{shown.join(" · ")}</div>
  )
}

const DAY_MS = 86_400_000

interface NotesFooterProps {
  notes?: TimeSeriesNote[]
  /** The bucket's instant and exclusive end. */
  bucket?: number
  end?: number
  hint?: string
  color: string
  formatDate: (date: Date) => string
}

/**
 * The hovered bucket's notes under its figures, each with the marker's colour down its left
 * edge and a small line naming the author and the day. The day is left off only where the
 * tooltip's own heading already says it: a bucket no wider than a day, holding a note on that
 * very instant. Then what a click does, where the chart takes one; with neither notes nor a
 * click to explain it renders nothing at all.
 */
function NotesFooter({ notes, bucket, end, hint, color, formatDate }: NotesFooterProps) {
  const shown = notes?.slice(0, TOOLTIP_NOTES) ?? []
  const rest = (notes?.length ?? 0) - shown.length
  const dayBucket = bucket !== undefined && end !== undefined && end - bucket <= DAY_MS

  if (!shown.length) {
    return hint ? <div className={tooltipLabelClasses}>{hint}</div> : null
  }

  return (
    <div className="grid gap-1.5">
      {shown.map((note, index) => (
        <div
          key={index}
          className="min-w-0 border-l-2 border-(--color-note) pl-2"
          style={{ "--color-note": color } as CSSProperties}
        >
          <Eyebrow
            parts={[
              note.author,
              !(dayBucket && note.date.getTime() === bucket) && formatDate(note.date),
            ]}
          />
          {/* One line, whatever its length: a note runs to a paragraph, and a tooltip that
              grew to hold one would cover the chart it reports on. */}
          <div className="truncate font-medium">{note.text}</div>
        </div>
      ))}

      {rest > 0 && (
        <div className={tooltipLabelClasses}>
          and {rest} more {rest === 1 ? "note" : "notes"}
        </div>
      )}

      {hint && (
        // 8px either side of the rule, like the one the tooltip draws over this footer:
        // the grid's 6px gap plus 2px, then the same padding below.
        <div className={cn(tooltipLabelClasses, "mt-0.5 border-t pt-2", tooltipRuleClasses)}>
          {hint}
        </div>
      )}
    </div>
  )
}

interface SeriesLegendProps {
  series: (TimeSeriesSeries & { color: string })[]
  /** Absent for a metric with no meaningful sum. */
  totals?: Map<string, number>
  formatValue: (value: number) => string
}

/**
 * One entry per line of a multi-series plot: the line's swatch, its name and its total over
 * the range. Left-aligned above the plot, so the names are read before the lines they label.
 */
function SeriesLegend({ series, totals, formatValue }: SeriesLegendProps) {
  return (
    <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {series.map(entry => (
        <div key={entry.key} className="flex items-center gap-1.5">
          {/* A dash, not a dot: it reads as the line it stands for. */}
          <span
            aria-hidden
            className="h-0.5 w-2.5 shrink-0 rounded-[1px] bg-(--color-swatch)"
            style={{ "--color-swatch": entry.color } as CSSProperties}
          />
          <span className="text-secondary-foreground">{entry.label}</span>
          {totals && (
            <span className="font-medium tabular-nums">
              {formatValue(totals.get(entry.key) ?? 0)}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

/** The outline segment, inset by half its stroke so the dashes sit inside the bar's width. */
function outlineShape(props: BarShapeProps) {
  return <Rectangle {...props} x={props.x + 0.5} width={props.width - 1} radius={[2, 2, 0, 0]} />
}

/** A bar with rounded top corners, except where the `key` series stacks on it and rounds instead. */
function roundedUnless(key: keyof TimeSeriesPoint) {
  return (props: BarShapeProps) => {
    const payload = props.payload as TimeSeriesPoint | undefined
    const stacked = ((payload?.[key] as number | undefined) ?? 0) > 0
    return <Rectangle {...props} radius={stacked ? undefined : [2, 2, 0, 0]} />
  }
}

export interface TimeSeriesChartProps extends Omit<ComponentProps<"div">, "children"> {
  data: TimeSeriesPoint[]
  /**
   * The series name, shown in the tooltip. Under `series` it is the chart's accessible name
   * instead; each line carries its own label.
   */
  label: string
  /**
   * Series colour; one of the `--color-chart-*` tokens.
   */
  color?: string
  /**
   * Multi-series mode: one line per entry, read from `point.values[key]`, all on the value
   * axis. Draws no gradient and no `previous` line; lists every line in the tooltip, largest
   * first, and a legend of totals above the plot. Meant for up to three lines.
   */
  series?: TimeSeriesSeries[]
  /**
   * Whether the legend sums each line over the range. Off for a metric that does not add up
   * across buckets (a rate, an average duration), where the legend names the lines alone.
   */
  seriesTotals?: boolean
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
   * A note's day in the tooltip: short by default ("Sep 6"). Separate from `formatDate`, which
   * follows the bucket size and drops the day on a monthly axis.
   */
  formatNoteDate?: (date: Date) => string
  /**
   * Tooltip heading: long by default ("September 6, 2026").
   */
  formatTooltipDate?: (date: Date) => string
  /**
   * A fixed scale (a rate pinned to `[0, 100]`) instead of a rounded top over the data.
   */
  domain?: [number, number]
  /**
   * Line shape: a smooth curve through the points by default, or straight segments between
   * them (`"linear"`) so each bucket reads as a corner.
   */
  curve?: "smooth" | "linear"
  /**
   * The line through `value` (default), or the `bar` series alone (`"bar"`) at full scale on
   * the left axis: a sum per bucket, such as money, rather than a level. As the chart, a
   * compared period (`previous`, in the bar's unit) is a hatched bar beside each one. The bar
   * element is the same either way, so switching morphs the bars instead of redrawing them.
   */
  shape?: "line" | "bar"
  /**
   * The bar series' name (tooltip and legend); shown when any point carries a `bar`.
   */
  barLabel?: string
  /** The outline series' name (tooltip); shown when any point carries an `outline`. */
  outlineLabel?: string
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
  /**
   * Notes pinned to dates; drawn as markers on the baseline of the bucket that holds them and
   * listed in that bucket's tooltip.
   */
  notes?: TimeSeriesNote[]
  /**
   * Marker and tooltip colour for notes; one of the `--color-chart-*` tokens.
   */
  noteColor?: string
  /**
   * The exclusive end of the bucket starting at `date`. Only the trailing bucket needs it,
   * since every other bucket ends where the next begins, and only because a month bucket's
   * width can't be read off the series; without it the last bucket is as wide as the one
   * before.
   */
  bucketEnd?: (date: Date) => Date
  /**
   * Called with the clicked bucket's date and exclusive end. The cursor turns into a pointer
   * when set.
   */
  onPointClick?: (date: Date, end: Date) => void
}

/**
 * The single time series: a smooth gradient area with a right-hand value axis on round grid
 * lines and evenly spaced date ticks along the bottom. A compared period draws as a dashed
 * line in the same hue. Notes pinned to dates mark their bucket on the baseline and list
 * themselves in its tooltip. With `series` set it is several plain lines on that same axis,
 * under a legend of totals.
 */
export function TimeSeriesChart({
  data,
  label,
  color = DEFAULT_COLOR,
  series,
  seriesTotals = true,
  formatTick = value => compactNumber.format(value),
  formatValue = value => wholeNumber.format(value),
  formatDate = date => shortDate.format(date),
  formatNoteDate = date => shortDate.format(date),
  formatTooltipDate = date => longDate.format(date),
  domain,
  curve = "smooth",
  shape = "line",
  barLabel = "",
  outlineLabel = "",
  barColor = BAR_COLOR,
  formatBarTick = value => compactNumber.format(value),
  formatBarValue = value => wholeNumber.format(value),
  notes = [],
  noteColor = NOTE_COLOR,
  bucketEnd,
  onPointClick,
  className,
  ...props
}: TimeSeriesChartProps) {
  const type = curve === "smooth" ? "monotone" : "linear"
  const asBars = shape === "bar"
  // The compared period's tooltip swatch: a dashed outline in the series' own hue, since a
  // swatch can show neither a hatched bar nor a dashed line.
  const previousColor = `color-mix(in oklab, ${barColor} 45%, transparent)`
  const ids = useId().replace(/:/g, "")
  const fillId = `fill-${ids}`
  const hatchId = `hatch-${ids}`
  // Every line with its colour settled, so the plot, the tooltip and the legend agree on it.
  const lines = (series ?? []).map((entry, index) => ({
    ...entry,
    color: entry.color ?? SERIES_COLORS[index % SERIES_COLORS.length] ?? DEFAULT_COLOR,
  }))
  const multi = lines.length > 0
  const compared = !multi && data.some(point => point.previous !== undefined)
  const hasBars = asBars || data.some(point => (point.bar ?? 0) > 0)
  const hasOutline = data.some(point => (point.outline ?? 0) > 0)
  const reducedMotion = useReducedMotion()

  // The plot mounts one render after the rest of the chart, in a render React can interrupt.
  // Recharts draws in several passes (measure, register the axes, draw), and mounted inside a
  // page's first render those all run in the page's own task, on top of everything else it
  // draws. Its box keeps its height meanwhile, so nothing around it moves.
  const plotted = useDeferredValue(true, false)

  // The plot's width decides how many date labels fit; measured, since the chart fills
  // whatever card it sits in.
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  const width = useElementWidth(element, { deferred: false }) ?? 0
  const tickCount = Math.max(2, Math.floor((width - AXIS_WIDTH) / TICK_PITCH))

  // A tap shows the tooltip through the synthetic mouse events a touch emits, and nothing
  // ever hides it: no pointer leaves a touch screen. So the tooltip lives only while a finger
  // moves on the chart, and lifting it (or the browser taking the touch to scroll) hides it.
  // A move rather than a press, since recharts keeps the last tap's index until the next
  // move and would flash the old bucket on a press; a mouse move brings it back the same way.
  const [lifted, setLifted] = useState(false)
  const previousLabel = `${label} (previous)`
  // Keyed by what each drawn series is named, which is how the tooltip finds its entry.
  const config: ChartConfig = {
    ...(multi
      ? Object.fromEntries(lines.map(line => [line.key, { label: line.label, color: line.color }]))
      : {
          value: { label, color },
          previous: {
            label: previousLabel,
            color: asBars ? previousColor : color,
            indicator: "outline" as const,
          },
        }),
    ...(hasBars && { bar: { label: asBars ? label : barLabel, color: barColor } }),
    ...(hasOutline && {
      outline: { label: outlineLabel, color: barColor, indicator: "outline" as const },
    }),
  }

  // A numeric time axis, so buckets sit at their true positions and the ticks picked from
  // them come out evenly spaced whatever the bucket size.
  const times = data.map(point => point.date.getTime())
  const lastDate = data[data.length - 1]?.date
  const endOfLast = bucketEnd && lastDate ? bucketEnd(lastDate).getTime() : undefined
  // The tooltip reads a bucket's notes straight off the hovered point's payload.
  const bucketed = bucketNotes(times, notes, endOfLast)
  const points = data.map((point, index) => {
    const time = times[index] ?? 0
    // The bucket's end: the next bucket, or for the last one what `bucketEnd` says (else as
    // wide as the one before).
    const end = times[index + 1] ?? endOfLast ?? time + (time - (times[index - 1] ?? time))
    // Each line's figure under its own flat key, beside the point's own fields.
    const figures = Object.fromEntries(
      lines.map(line => [seriesDataKey(line.key), point.values?.[line.key] ?? 0]),
    )
    return { ...point, ...figures, time, end, notes: bucketed.get(time) ?? [] }
  })
  const first = times[0] ?? 0
  const last = times[times.length - 1] ?? first
  const xTicks = pickTicks(times, Math.min(tickCount, points.length))
  const byTime = new Map(points.map(point => [point.time, point.date]))
  const labels = new Map(xTicks.map(tick => [tick, formatDate(byTime.get(tick) ?? new Date(tick))]))

  // Grid, axis labels and the area's baseline: round lines over the data, or an explicit
  // domain split into equal intervals. Hidden behind the bars, so nothing to fit then. Every
  // line of a multi-series chart shares the one axis, so the scale spans them all.
  const values = asBars
    ? [0]
    : multi
      ? data.flatMap(point => lines.map(line => point.values?.[line.key] ?? 0))
      : data.flatMap(point => [
          point.value,
          ...(point.previous === undefined ? [] : [point.previous]),
        ])
  const max = Math.max(...values, 0)
  const totals = seriesTotals
    ? new Map(lines.map(line => [line.key, seriesTotal(data, line.key)]))
    : undefined
  const yTicks = domain
    ? domainTicks(domain)
    : niceTicks(max, { integer: values.every(Number.isInteger), format: formatTick })
  const [low, top] = domain ?? [0, yTicks[yTicks.length - 1] ?? 1]

  // The bar series rides its own left axis, over the same fixed intervals so both sets of labels
  // sit on the same grid lines. As an overlay its top is scaled to twice the tallest bar so the
  // bars fill about half the plot and read as a backdrop under the line, rather than towering
  // over it; as the main series it is the chart's scale.
  const bars = data.flatMap(point => [
    (point.bar ?? 0) + (point.outline ?? 0),
    ...(asBars && point.previous !== undefined ? [point.previous] : []),
  ])
  const barMax = Math.max(...bars, 0)
  const barTicks = niceTicks(asBars ? barMax : barMax * 2, {
    integer: bars.every(Number.isInteger),
    format: formatBarTick,
  })
  const barTop = barTicks[barTicks.length - 1] ?? 1

  return (
    <div
      ref={setElement}
      className={cn("flex flex-col", onPointClick && "cursor-pointer", className)}
      {...props}
      onPointerMove={() => setLifted(false)}
      onPointerUp={event => event.pointerType !== "mouse" && setLifted(true)}
      onPointerCancel={() => setLifted(true)}
    >
      {multi && <SeriesLegend series={lines} totals={totals} formatValue={formatValue} />}

      {/* The plot runs to the SVG's edges (no side margins), so the active dot on the first
          point and the widest right-axis label would be clipped by the SVG box; let it
          overflow into the card's padding instead. */}
      {plotted ? (
        <ChartContainer
          config={config}
          aria-label={multi ? label : undefined}
          className="aspect-auto h-64 w-full [&_.recharts-surface]:overflow-visible"
        >
          <ComposedChart
            data={points}
            margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
            // A compared pair sits close (2px) and well inside its bucket, so the pairs read as
            // pairs and never as an even run of bars.
            barGap={2}
            barCategoryGap={asBars && compared ? "20%" : undefined}
            onClick={
              onPointClick &&
              (state => {
                // Null when the click landed in an axis gutter, or on a tap with no preceding
                // move: `Number(null)` is 0, which would open the first bucket instead.
                if (state.activeTooltipIndex == null) return
                // With a Tooltip mounted recharts hands the active index down as a string.
                const index = Number(state.activeTooltipIndex)
                const point = points[index]
                if (!Number.isInteger(index) || !point) return
                const next = points[index + 1]?.date
                // The trailing bucket's end when it can be told; else as wide as the one before.
                const end =
                  next ??
                  new Date(
                    endOfLast ??
                      point.time + (point.time - (points[index - 1]?.time ?? point.time)),
                  )
                onPointClick(point.date, end)
              })
            }
          >
            <defs>
              {/* The wash under the line fades from a quarter of the series' hue at the line to
                  nothing at the baseline, the same gradient as `Sparkline`. */}
              <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.25} />
                <stop offset="95%" stopColor={color} stopOpacity={0.01} />
              </linearGradient>
              {/* The compared period's bars: diagonal hatching in the bars' colour, which
                  reads as "the earlier one" beside a solid bar without a legend. */}
              <pattern
                id={hatchId}
                width="5"
                height="5"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="5" height="5" fill={barColor} fillOpacity={0.12} />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="5"
                  stroke={barColor}
                  strokeWidth="1.5"
                  strokeOpacity={0.55}
                />
              </pattern>
            </defs>

            {/* The line's axis; hidden behind the bars, which carry their own on this side. */}
            <YAxis
              yAxisId="value"
              orientation="right"
              hide={asBars}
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
                // Beside a line the bar's own scale sits opposite it; as the chart itself it
                // takes the side every other chart's values are read on.
                orientation={asBars ? "right" : "left"}
                ticks={barTicks}
                domain={[0, barTop]}
                width={AXIS_WIDTH}
                axisLine={false}
                tickLine={false}
                tickSize={0}
                tickMargin={8}
                tick={<ValueTick format={formatBarTick} anchor={asBars ? undefined : "end"} />}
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
              padding={hasBars ? { left: asBars ? 28 : 16, right: asBars ? 28 : 16 } : undefined}
              axisLine={false}
              tickLine={false}
              tickMargin={4}
              minTickGap={0}
              tick={<EdgeTick labels={labels} first={first} last={last} />}
            />

            <CartesianGrid
              yAxisId={asBars ? "bar" : "value"}
              vertical={false}
              strokeDasharray="2 3"
              className="stroke-border"
            />

            <ChartTooltip
              active={lifted ? false : undefined}
              isAnimationActive={false}
              cursor={{ className: "stroke-foreground/25" }}
              // The chart's own series first, its compared period under it, the outline last,
              // whatever the draw order. Several lines read largest first, so the tooltip's
              // order is the order the lines stack in at that point.
              itemSorter={item =>
                multi
                  ? item.dataKey === "bar"
                    ? Number.POSITIVE_INFINITY
                    : -Number(item.value ?? 0)
                  : item.dataKey === "value"
                    ? 0
                    : item.dataKey === "bar"
                      ? asBars
                        ? 1
                        : 2
                      : item.dataKey === "previous"
                        ? asBars
                          ? 2
                          : 1
                        : 3
              }
              // recharts hands its own `content` down; it collides with the div attribute.
              content={contentProps => (
                <ChartTooltipContent
                  {...contentProps}
                  content={undefined}
                  // A bucket that took no money and lost none has no bar or outline row to
                  // report. A bar chart's own series stays whatever its value.
                  payload={contentProps.payload?.filter(
                    item =>
                      (item.dataKey !== "outline" && (item.dataKey !== "bar" || asBars)) ||
                      Number(item.value) > 0,
                  )}
                  // Bounded rather than fixed: the floor keeps a bucket with no notes from
                  // shrinking to its figures, the cap makes a note truncate rather than widen the
                  // tooltip over the chart it reports on. Between the two it moves at most 32px
                  // from one bucket to the next.
                  className="min-w-48 max-w-56"
                  formatter={(value, _name, item) =>
                    (item?.dataKey === "bar" ||
                      item?.dataKey === "outline" ||
                      (item?.dataKey === "previous" && asBars)
                      ? formatBarValue
                      : formatValue)(Number(value))
                  }
                  labelFormatter={(_label, payload) => {
                    const date = payload?.[0]?.payload?.date
                    return date instanceof Date ? formatTooltipDate(date) : ""
                  }}
                  details={contentProps.payload?.[0]?.payload?.details}
                  footer={
                    <NotesFooter
                      notes={contentProps.payload?.[0]?.payload?.notes}
                      bucket={contentProps.payload?.[0]?.payload?.time}
                      end={contentProps.payload?.[0]?.payload?.end}
                      hint={onPointClick ? "Click to add a note" : undefined}
                      color={noteColor}
                      formatDate={formatNoteDate}
                    />
                  }
                />
              )}
            />

            {/* Mounted whenever there is a comparison, drawing nothing behind a line: recharts
                lays stacked groups out in mount order, and last period has to be on screen
                before the bars it sits left of, or a switch to the bars would put it right.
                `hide` keeps the mounted-but-empty one out of the bar layout, which is by visible
                bars only: without it the overlay bars give up half their width to a gap. */}
            {compared && (
              <Bar
                yAxisId="bar"
                dataKey={asBars ? "previous" : "none"}
                hide={!asBars}
                stackId="previous"
                name={previousLabel}
                fill={`url(#${hatchId})`}
                radius={[2, 2, 0, 0]}
                maxBarSize={24}
                isAnimationActive={!reducedMotion}
                animationDuration={ANIMATION_DURATION}
                animationEasing={ANIMATION_EASING}
              />
            )}

            {/* One element as overlay and as chart, so a switch morphs the bars. Keyed on the
                comparison: recharts lays stacks out in mount order, and a compared period that
                mounts later would land right of bars already on screen. */}
            {hasBars && (
              <Bar
                key={compared ? "bar-compared" : "bar"}
                yAxisId="bar"
                dataKey="bar"
                stackId="bar"
                name={asBars ? label : barLabel}
                fill={barColor}
                fillOpacity={0.9}
                shape={roundedUnless("outline")}
                maxBarSize={24}
                isAnimationActive={!reducedMotion}
                animationDuration={ANIMATION_DURATION}
                animationEasing={ANIMATION_EASING}
              />
            )}

            {hasOutline && (
              <Bar
                key={compared ? "outline-compared" : "outline"}
                yAxisId="bar"
                dataKey="outline"
                stackId="bar"
                name={outlineLabel}
                fill={barColor}
                fillOpacity={0.15}
                stroke={barColor}
                strokeDasharray="3 2"
                strokeOpacity={0.7}
                shape={outlineShape}
                maxBarSize={24}
                isAnimationActive={!reducedMotion}
                animationDuration={ANIMATION_DURATION}
                animationEasing={ANIMATION_EASING}
              />
            )}

            {!asBars && !multi && (
              <Area
                yAxisId="value"
                dataKey="value"
                name={label}
                type={type}
                stroke={color}
                strokeWidth={2}
                fill={`url(#${fillId})`}
                dot={false}
                activeDot={!lifted}
                isAnimationActive={!reducedMotion}
                animationDuration={ANIMATION_DURATION}
                animationEasing={ANIMATION_EASING}
              />
            )}

            {compared && !asBars && (
              <Area
                yAxisId="value"
                dataKey="previous"
                name={previousLabel}
                type={type}
                stroke={color}
                strokeWidth={1.5}
                strokeDasharray="4 3"
                // The weight of a `-muted` token: the same hue, plainly behind the solid line.
                strokeOpacity={0.45}
                fill="none"
                dot={false}
                activeDot={!lifted}
                isAnimationActive={!reducedMotion}
                animationDuration={ANIMATION_DURATION}
                animationEasing={ANIMATION_EASING}
              />
            )}

            {/* Named by key, which is the tooltip's way into `config` for the label and hue. */}
            {lines.map(line => (
              <Area
                key={line.key}
                yAxisId="value"
                dataKey={seriesDataKey(line.key)}
                name={line.key}
                type={type}
                stroke={line.color}
                strokeWidth={2}
                fill="none"
                dot={false}
                activeDot={!lifted}
                isAnimationActive={!reducedMotion}
                animationDuration={ANIMATION_DURATION}
                animationEasing={ANIMATION_EASING}
              />
            ))}

            {/* Last, so the markers sit over the area they mark the baseline of. A diamond in
                its own colour, the shape Plausible settled on: a dot the size of the line would
                read as a data point, and one small enough not to would read as nothing. */}
            {[...bucketed.keys()].map(time => (
              <ReferenceDot
                key={time}
                x={time}
                // On the axis that is shown: a hidden axis draws no reference marks.
                y={asBars ? 0 : low}
                yAxisId={asBars ? "bar" : "value"}
                ifOverflow="visible"
                shape={({ cx, cy }) => (
                  <rect
                    x={-4.5}
                    y={-4.5}
                    width={9}
                    height={9}
                    transform={`translate(${cx} ${cy}) rotate(45)`}
                    fill={noteColor}
                    stroke="var(--color-card)"
                    strokeWidth={1.5}
                  />
                )}
              />
            ))}
          </ComposedChart>
        </ChartContainer>
      ) : (
        <div className="h-64 w-full" />
      )}
    </div>
  )
}
