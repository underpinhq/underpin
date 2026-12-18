"use client"

import {
  areaY,
  barY,
  type ChartControl,
  type ChartGuideLineStyle,
  createMark,
  defineChart,
  dot,
  group,
  lineY,
  type MarkFocusGuide,
  type SceneNode,
} from "@tanstack/charts"
import { d3Curve } from "@tanstack/charts/d3/shape"
import { motion } from "@tanstack/charts/motion"
import { RendererChart } from "@tanstack/charts/react/tooltip"
import { scaleBand } from "@tanstack/charts/scales/band"
import { scaleLinear } from "@tanstack/charts/scales/linear"
import { type ChartTooltipExtension, tooltip } from "@tanstack/charts/tooltip"
import { portal } from "@tanstack/charts/tooltip/portal"
import { DAY_MS } from "@underpin/utils"
import { curveLinear, curveMonotoneX } from "d3-shape"
import {
  type ComponentProps,
  type CSSProperties,
  type PointerEvent,
  useDeferredValue,
  useId,
  useRef,
  useState,
} from "react"
import { flushSync } from "react-dom"
import { type ChartTooltipItem, ChartTooltipContent } from "../components/primitives/chart"
import { CHART_TRANSITION } from "./animation"
import { splitCurve } from "./chart-curve"
import { tooltipLabelClasses, tooltipRuleClasses } from "./classes"
import { useElementWidth } from "./media"
import {
  bucketNotes,
  AREA_FADE,
  countPartialStart,
  countRunning,
  domainTicks,
  extendTicksBelow,
  listUpcoming,
  niceTicks,
  pickTicks,
  SERIES_COLORS,
  seriesTotal,
  type TimeSeriesNote,
  type TimeSeriesPoint,
  type TimeSeriesSeries,
} from "./time-series"
import { getBarScale, isOutlined } from "./time-series-bars"
import { PLOT_HEIGHT } from "./time-series-layout"
import { cn } from "./variants"

const DEFAULT_COLOR = "var(--color-chart-1)"
const BAR_COLOR = "var(--color-chart-2)"
const OUTLINE_COLOR = "var(--color-danger)"
const NOTE_COLOR = "var(--color-chart-3)"
const LABEL_RISE = 8
// Reserve space for labels inside the plot while grid lines span the full width.
const PLOT_INSET = 40
const DATE_AXIS_HEIGHT = 27
const PLOT_TOP = 8 + LABEL_RISE
const PLOT_AREA_HEIGHT = PLOT_HEIGHT - PLOT_TOP - DATE_AXIS_HEIGHT
const TICK_FONT_SIZE = 11
const GRID: ChartGuideLineStyle = {
  stroke: "var(--color-edge)",
  strokeOpacity: 1,
  strokeDasharray: "2 3",
}
const BAR_RADIUS = 2
const BAR_MAX_WIDTH = 18
const BAR_OPACITY = 0.7
const PARTIAL_OPACITY = 0.15
const BAR_SHARE = 0.8
const LONE_BANDWIDTH = 48
// A single point needs a marker because a line requires two points.
const LONE_POINT_RADIUS = 3
const PAIR_PADDING = 0.08
const NOTE_RADIUS = 6.4
const RENDERER = motion({ initial: false, transition: CHART_TRANSITION })

const TICK_PITCH = 80
const TICK_CHARACTER_WIDTH = 0.6

const TOOLTIP_NOTES = 2

// Match the renderer’s bar widths so paired bars at the edges clear the labels.
function measureBarReach(bandwidth: number, paired: boolean) {
  if (!paired) return Math.min(bandwidth, BAR_MAX_WIDTH) / 2
  const step = bandwidth / (2 + PAIR_PADDING)
  return (step + Math.min((1 - PAIR_PADDING) * step, BAR_MAX_WIDTH)) / 2
}

interface EyebrowProps {
  parts: (string | false | undefined)[]
}

function Eyebrow({ parts }: EyebrowProps) {
  const shown = parts.filter(Boolean)
  if (!shown.length) return null
  return <div className={cn(tooltipLabelClasses, "truncate text-2xs")}>{shown.join(" · ")}</div>
}

interface NotesFooterProps {
  notes?: TimeSeriesNote[]
  bucket?: number
  end?: number
  hint?: string
  color: string
  formatDate: (date: Date) => string
}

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
          <div className="truncate font-medium">{note.text}</div>
        </div>
      ))}

      {rest > 0 && (
        <div className={tooltipLabelClasses}>
          and {rest} more {rest === 1 ? "note" : "notes"}
        </div>
      )}

      {hint && (
        <div className={cn(tooltipLabelClasses, "mt-0.5 border-t pt-2", tooltipRuleClasses)}>
          {hint}
        </div>
      )}
    </div>
  )
}

type PlotSeries = TimeSeriesSeries & { color: string }

interface SeriesLegendProps {
  series: PlotSeries[]
  /** Omit for metrics that cannot be summed, such as rates. */
  totals?: Map<string, number>
  formatValue: (value: number) => string
}

function SeriesLegend({ series, totals, formatValue }: SeriesLegendProps) {
  return (
    <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {series.map(entry => (
        <div key={entry.key} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-0.5 w-2.5 shrink-0 rounded-[1px] bg-(--color-swatch)"
            style={{ "--color-swatch": entry.color } as CSSProperties}
          />
          <span className="text-ink-secondary">{entry.label}</span>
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

// Commit the latest portal update before the guide paints. A chart update can run inside
// a React layout effect, so wait until the current call stack finishes before flushing.
function syncTooltipBody<T>(notify: (target: T) => void) {
  let revision = 0
  return (target: T) => {
    const current = ++revision
    queueMicrotask(() => {
      if (current === revision) flushSync(() => notify(target))
    })
  }
}

const syncedTooltip: ChartTooltipExtension = {
  ...tooltip,
  create(context) {
    const change = context.bodyChange()
    const notify = change && syncTooltipBody(change)
    return tooltip.create({ ...context, bodyChange: () => notify })
  },
}

interface PlotPoint extends TimeSeriesPoint {
  time: number
  end: number
  notes: TimeSeriesNote[]
}

// A focus-only guide updates its own layer. Retargeting marks would animate the entire plot.
function focusGuide(lines: PlotSeries[], color: string, asBars: boolean) {
  return createMark<PlotPoint>(() => ({
    id: "focus",
    focusGuideOnly: true,
    channels: {},
    render({ chart, surface, scales }) {
      const xScale = scales.x
      const yScale = scales.y
      if (!xScale || !yScale) return { nodes: [] }

      const mapY = yScale.map
      const bottom = chart.y + chart.height
      const guide: MarkFocusGuide = {
        key: "focus",
        markId: "focus",
        chart,
        surface,
        motion: false,
        resolve({ focus }) {
          if (!focus) return
          // TanStack erases the datum type in guide resolvers. Every mark uses PlotPoint.
          const point = focus.primary.datum as PlotPoint
          const cx = xScale.map(point.time)
          const children: SceneNode[] = [
            {
              kind: "rule",
              key: "focus:rule",
              x1: cx,
              x2: cx,
              y1: chart.y,
              y2: bottom,
              style: { stroke: "var(--chart-rule)", strokeWidth: 1 },
            },
          ]

          function addMarker(key: string, value: number, fill: string) {
            if (!Number.isFinite(value)) return
            children.push({
              kind: "dot",
              key: `focus:${key}`,
              x: cx,
              y: mapY(value),
              radius: 4,
              style: { fill, stroke: "var(--color-surface)", strokeWidth: 2 },
            })
          }

          if (lines.length) {
            for (const line of lines) {
              addMarker(`series-${line.key}`, point.values?.[line.key] ?? 0, line.color)
            }
          } else if (!asBars) {
            addMarker("value", point.value, color)
            if (point.previous !== undefined) addMarker("previous", point.previous, color)
          }

          return { kind: "group", key: "focus", children }
        },
      }
      return { nodes: [], focusGuides: [guide] }
    },
  }))
}

// A control draws the diamonds in their own group, outside the chart's marks.
function noteMarkers(
  times: number[],
  baseline: number,
  scaleId: string,
  color: string,
): ChartControl {
  return {
    id: "notes",
    resolve({ scales }) {
      const xScale = scales.x
      const yScale = scales[scaleId]
      if (!xScale || !yScale) return { nodes: [] }
      const cy = yScale.map(baseline)

      const children: SceneNode[] = times.map(time => {
        const cx = xScale.map(time)
        return {
          kind: "area",
          key: `note-${time}`,
          points: [
            [cx, cy - NOTE_RADIUS],
            [cx + NOTE_RADIUS, cy],
            [cx, cy + NOTE_RADIUS],
            [cx - NOTE_RADIUS, cy],
          ],
          style: { fill: color, stroke: "var(--color-surface)", strokeWidth: 1.5 },
        }
      })
      return { nodes: [{ kind: "group", key: "notes", children }] }
    },
  }
}

export interface TimeSeriesChartProps extends Omit<ComponentProps<"div">, "children"> {
  data: TimeSeriesPoint[]
  /**
   * Tooltip label for a single line. With `series`, each line has its own label and this names the
   * chart.
   */
  label: string
  /** Override the chart name to add context such as a date range. */
  "aria-label"?: string
  color?: string
  /**
   * Plots one line per `point.values[key]` without a gradient or comparison line. The tooltip
   * lists values from largest to smallest.
   */
  series?: TimeSeriesSeries[]
  /** Defaults to `true`. Disable for rates and averages that cannot be summed across buckets. */
  seriesTotals?: boolean
  /** Compact value for axis labels, such as “5.9K”. */
  formatTick: (value: number) => string
  /** Full value for the tooltip, such as “5,912”. */
  formatValue: (value: number) => string
  /** Short date for the time axis. */
  formatDate: (date: Date) => string
  /** Defaults to `formatDate`. Include the day when the axis only shows hours. */
  formatNoteDate?: (date: Date) => string
  /** Date in the tooltip heading. */
  formatTooltipDate: (date: Date) => string
  /** Fixes the scale, for example `[0, 100]` for percentages. */
  domain?: [number, number]
  /** Defaults to `smooth`. Use `linear` to connect points with straight segments. */
  curve?: "smooth" | "linear"
  /**
   * Defaults to a line through `value`. Use `bar` to plot only bars and show `previous` as a
   * hatched bar beside each one.
   */
  shape?: "line" | "bar"
  barLabel?: string
  outlineLabel?: string
  /** Defaults to `--color-danger`. */
  outlineColor?: string
  barColor?: string
  /** Defaults to `formatTick`. */
  formatBarTick?: (value: number) => string
  /** Defaults to `formatValue`. */
  formatBarValue?: (value: number) => string
  /** Marks dates on the baseline and lists notes in the corresponding tooltip. */
  notes?: TimeSeriesNote[]
  noteColor?: string
  /**
   * Exclusive end of each bucket. Supply for variable widths such as months, since the last bucket
   * otherwise inherits the preceding width.
   */
  bucketEnd?: (date: Date) => Date
  /** Extend the axis beyond the data to show an unfinished range. `bucketEnd` sets the spacing. */
  axisEnd?: Date
  /** Receives the bucket start and exclusive end. */
  onPointClick?: (date: Date, end: Date) => void
  /** Appears in the tooltip only when `onPointClick` is set. */
  pointClickHint?: string
  /** Hides value labels on both sides and keeps the grid. */
  hideValueAxis?: boolean
}

// Removing the axis would also remove its grid lines.
function formatNoTick() {
  return ""
}

export function TimeSeriesPlot({
  data,
  label,
  color = DEFAULT_COLOR,
  series,
  seriesTotals = true,
  formatTick,
  formatValue,
  formatDate,
  formatNoteDate = formatDate,
  formatTooltipDate,
  domain,
  curve = "smooth",
  shape = "line",
  barLabel = "",
  outlineLabel = "",
  outlineColor = OUTLINE_COLOR,
  barColor = BAR_COLOR,
  formatBarTick = formatTick,
  formatBarValue = formatValue,
  notes = [],
  noteColor = NOTE_COLOR,
  bucketEnd,
  axisEnd,
  onPointClick,
  pointClickHint,
  hideValueAxis = false,
  className,
  "aria-label": accessibleName,
  ...props
}: TimeSeriesChartProps) {
  const asBars = shape === "bar"
  const previousColor = `color-mix(in oklab, ${barColor} 45%, transparent)`
  const hatchId = `hatch-${useId()}`
  const lines = (series ?? []).map((entry, index) => ({
    ...entry,
    color: entry.color ?? SERIES_COLORS[index % SERIES_COLORS.length] ?? DEFAULT_COLOR,
  }))
  const multi = lines.length > 0
  const compared = !multi && data.some(point => point.previous !== undefined)
  const hasOutline = data.some(isOutlined)
  const hasRefunds = data.some(point => (point.outline ?? 0) > 0)
  const hasBars = asBars || hasRefunds || data.some(point => (point.bar ?? 0) !== 0)
  function getBarColor(point: TimeSeriesPoint) {
    return (point.bar ?? 0) < 0 ? outlineColor : barColor
  }
  // Defer chart construction so the page can render before the plot.
  const plotted = useDeferredValue(true, false)
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  const plotWidth = useElementWidth(element, { deferred: false }) ?? 0
  const pairs = asBars && compared
  const insetLeft = hasBars && !asBars && !hideValueAxis ? PLOT_INSET : 0
  const insetRight = hideValueAxis ? 0 : PLOT_INSET
  const times = data.map(point => point.date.getTime())
  const first = times[0] ?? 0
  const lastDate = data[data.length - 1]?.date
  const endOfLast = bucketEnd && lastDate ? bucketEnd(lastDate).getTime() : undefined
  const lastGap = times.length > 1 ? (times.at(-1) ?? 0) - (times.at(-2) ?? 0) : 0
  function nextBucket(time: number) {
    return bucketEnd ? bucketEnd(new Date(time)).getTime() : time + lastGap
  }
  // Keep the remaining range empty so the latest point stays at the current time.
  const upcomingFrom =
    endOfLast ?? (lastDate && lastGap > 0 ? lastDate.getTime() + lastGap : undefined)
  const upcoming =
    axisEnd && upcomingFrom !== undefined
      ? listUpcoming(upcomingFrom, axisEnd.getTime(), nextBucket)
      : []
  const axisTimes = [...times, ...upcoming]
  const last = axisTimes[axisTimes.length - 1] ?? first
  const closest = Math.min(...times.slice(1).map((time, index) => time - (times[index] ?? 0)))
  function reachAt(width: number) {
    if (!hasBars) return 0
    const bandwidth =
      times.length > 1 ? (BAR_SHARE * width * closest) / (last - first) : LONE_BANDWIDTH
    return measureBarReach(bandwidth, pairs)
  }
  const edgeSpan = plotWidth - insetLeft - insetRight
  const reach = reachAt(edgeSpan - reachAt(edgeSpan) * 2)
  const startOffset = insetLeft + reach
  const endOffset = insetRight + reach
  const bucketSpan = plotWidth - startOffset - endOffset
  // Estimate label width from the first formatted date to account for different locales.
  const firstDate = data[0]?.date
  const labelWidth = firstDate
    ? formatDate(firstDate).length * TICK_FONT_SIZE * TICK_CHARACTER_WIDTH
    : 0
  const tickPitch = Math.max(TICK_PITCH, labelWidth * 1.5)
  const tickCount = Math.max(2, Math.floor(bucketSpan / tickPitch) + 1)
  const previousLabel = `${label} (previous)`
  // Wait for the tap’s click before dismissing, or the click will reopen the tooltip.
  const dismissTooltip = useRef<() => void>(undefined)
  const touched = useRef(false)
  function dismissAfterTouch() {
    if (touched.current) setTimeout(() => dismissTooltip.current?.(), 0)
  }
  function onLift(event: PointerEvent<HTMLDivElement>) {
    touched.current = event.pointerType !== "mouse"
    dismissAfterTouch()
  }

  const bucketed = bucketNotes(times, notes, endOfLast)
  const points: PlotPoint[] = data.map((point, index) => {
    const time = times[index] ?? 0
    const end = times[index + 1] ?? endOfLast ?? time + (time - (times[index - 1] ?? time))
    return { ...point, time, end, notes: bucketed.get(time) ?? [] }
  })
  const xTicks = pickTicks(axisTimes, Math.min(tickCount, axisTimes.length))
  const lone = points.length === 1
  const labels = new Map(xTicks.map(tick => [tick, formatDate(new Date(tick))]))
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
  const { barTicks, barLow, barTop, stepsBelow, getDrawnTop } = getBarScale(data, {
    asBars,
    formatBarTick,
    plotAreaHeight: PLOT_AREA_HEIGHT,
  })
  const lineTicks = extendTicksBelow(yTicks, stepsBelow)
  const lineLow = lineTicks[0] ?? low
  function formatLineTick(value: number) {
    return value < low ? "" : formatTick(value)
  }

  function tooltipItems(point: PlotPoint): ChartTooltipItem[] {
    const bar = point.bar ?? 0
    const outline = point.outline ?? 0
    const barRow: ChartTooltipItem[] =
      hasBars && (asBars || bar !== 0)
        ? [
            {
              key: "bar",
              label: asBars ? label : barLabel,
              value: formatBarValue(bar),
              color: getBarColor(point),
            },
          ]
        : []

    if (multi) {
      const rows = lines
        .map(line => ({ line, value: point.values?.[line.key] ?? 0 }))
        .sort((a, b) => b.value - a.value)
        .map(({ line, value }) => ({
          key: line.key,
          label: line.label,
          value: formatValue(value),
          color: line.color,
        }))
      return [...rows, ...barRow]
    }

    const valueRow: ChartTooltipItem[] = asBars
      ? []
      : [{ key: "value", label, value: formatValue(point.value), color }]
    const previousRow: ChartTooltipItem[] =
      compared && point.previous !== undefined
        ? [
            {
              key: "previous",
              label: previousLabel,
              value: (asBars ? formatBarValue : formatValue)(point.previous),
              color: asBars ? previousColor : color,
              indicator: "outline",
            },
          ]
        : []
    const outlineRow: ChartTooltipItem[] =
      hasRefunds && outline > 0
        ? [
            {
              key: "outline",
              label: outlineLabel,
              value: formatBarValue(outline),
              color: outlineColor,
            },
          ]
        : []

    return asBars
      ? [...barRow, ...previousRow, ...outlineRow]
      : [...valueRow, ...previousRow, ...barRow, ...outlineRow]
  }

  const curveFactory = curve === "smooth" ? curveMonotoneX : curveLinear
  const lineCurve = d3Curve(curveFactory)
  const running = countRunning(data)
  const leading = countPartialStart(data)
  const split = running + leading > 0 ? splitCurve(curveFactory, running, leading) : undefined
  const span = Math.max(last - first, 1)
  const msPerPixel = bucketSpan > 0 ? span / bucketSpan : 0
  const timeDomain = [first - startOffset * msPerPixel, first + span + endOffset * msPerPixel]
  const pairLayout = group({
    scale: scaleBand<string>().domain(["previous", "bar"]).padding(PAIR_PADDING),
  })

  // Keep every x for spacing and grouping. An undefined y2 skips the bar for that date.
  const partialBar = {
    x: "time",
    y1: 0,
    z: () => "bar",
    yScale: "bar",
    ...(pairs && { layout: pairLayout }),
  } as const

  const definition = defineChart({
    marks: [
      // Keep one curve under both the solid and dashed segments.
      ...(!asBars && !multi
        ? [
            areaY(points, {
              id: "area",
              x: "time",
              y1: low,
              y2: "value",
              fill: "url(#fill)",
              fillOpacity: 1,
              curve: lineCurve,
            }),
          ]
        : []),
      ...(pairs
        ? [
            barY(points, {
              id: "previous",
              x: "time",
              y1: 0,
              y2: point => point.previous ?? 0,
              z: () => "previous",
              yScale: "bar",
              fill: `url(#${hatchId})`,
              radius: { end: BAR_RADIUS },
              maxThickness: BAR_MAX_WIDTH,
              layout: pairLayout,
            }),
          ]
        : []),
      // Animate the outline from zero behind the bar so it cannot float above a growing bar.
      ...(hasOutline
        ? [
            // An opaque backing keeps translucent stacks uniform over grid lines.
            barY(points, {
              id: "outline-mask",
              x: "time",
              y1: 0,
              y2: getDrawnTop,
              z: () => "bar",
              yScale: "bar",
              fill: point => (isOutlined(point) ? "var(--color-surface)" : "transparent"),
              radius: { end: BAR_RADIUS },
              maxThickness: BAR_MAX_WIDTH,
              ...(pairs && { layout: pairLayout }),
            }),
            barY(points, {
              id: "outline",
              x: "time",
              y1: 0,
              y2: getDrawnTop,
              z: () => "bar",
              yScale: "bar",
              fill: point => (isOutlined(point) && !point.partial ? outlineColor : "transparent"),
              fillOpacity: BAR_OPACITY,
              radius: { end: BAR_RADIUS },
              maxThickness: BAR_MAX_WIDTH,
              ...(pairs && { layout: pairLayout }),
            }),
            ...(running + leading > 0
              ? [
                  barY(points, {
                    id: "outline-running",
                    ...partialBar,
                    y2: point =>
                      point.partial && isOutlined(point) ? getDrawnTop(point) : undefined,
                    fill: outlineColor,
                    fillOpacity: PARTIAL_OPACITY,
                    maxThickness: BAR_MAX_WIDTH,
                    radius: { end: BAR_RADIUS },
                  }),
                ]
              : []),
          ]
        : []),
      ...(hasBars
        ? [
            barY(points, {
              id: "bar-mask",
              x: "time",
              y1: 0,
              y2: point => (point.partial && !isOutlined(point) ? 0 : (point.bar ?? 0)),
              z: () => "bar",
              yScale: "bar",
              fill: "var(--color-surface)",
              radius: { end: point => (isOutlined(point) ? 0 : BAR_RADIUS) },
              maxThickness: BAR_MAX_WIDTH,
              ...(pairs && { layout: pairLayout }),
            }),
            barY(points, {
              id: "bar",
              x: "time",
              y1: 0,
              y2: point => (point.partial ? 0 : (point.bar ?? 0)),
              z: () => "bar",
              yScale: "bar",
              fill: getBarColor,
              fillOpacity: BAR_OPACITY,
              radius: { end: point => (isOutlined(point) ? 0 : BAR_RADIUS) },
              maxThickness: BAR_MAX_WIDTH,
              ...(pairs && { layout: pairLayout }),
            }),
            ...(running + leading > 0
              ? [
                  barY(points, {
                    id: "bar-running",
                    ...partialBar,
                    y2: point => (point.partial ? (point.bar ?? 0) : undefined),
                    fill: getBarColor,
                    fillOpacity: PARTIAL_OPACITY,
                    maxThickness: BAR_MAX_WIDTH,
                    radius: { end: point => (isOutlined(point) ? 0 : BAR_RADIUS) },
                  }),
                  // Outline the whole stack to avoid a dashed seam between segments.
                  barY(points, {
                    id: "bar-running-edge",
                    ...partialBar,
                    y2: point => {
                      if (!point.partial) return
                      return (point.bar ?? 0) < 0 ? (point.bar ?? 0) : getDrawnTop(point)
                    },
                    fill: "transparent",
                    stroke: point => ((point.bar ?? 0) !== 0 ? getBarColor(point) : "transparent"),
                    strokeOpacity: 0.7,
                    strokeDasharray: "3 2",
                    strokeWidth: 1,
                    inset: 0.5,
                    radius: { end: BAR_RADIUS },
                    maxThickness: BAR_MAX_WIDTH - 1,
                  }),
                ]
              : []),
          ]
        : []),
      ...(compared && !asBars
        ? [
            lineY(points, {
              id: "previous-line",
              x: "time",
              y: point => point.previous,
              stroke: color,
              strokeWidth: 1.5,
              strokeDasharray: "4 3",
              strokeOpacity: 0.7,
              curve: lineCurve,
            }),
          ]
        : []),
      ...(!asBars && !multi
        ? [
            lineY(points, {
              id: "value",
              x: "time",
              y: "value",
              stroke: color,
              strokeWidth: 2,
              curve: split?.complete ?? lineCurve,
            }),
            ...(split
              ? [
                  lineY(points, {
                    id: "value-running",
                    x: "time",
                    y: "value",
                    stroke: color,
                    strokeWidth: 2,
                    strokeDasharray: "4 4",
                    curve: split.running,
                  }),
                ]
              : []),
          ]
        : []),
      ...lines.flatMap(line => [
        lineY(points, {
          id: `series-${line.key}`,
          x: "time",
          y: point => point.values?.[line.key] ?? 0,
          stroke: line.color,
          strokeWidth: 2,
          curve: split?.complete ?? lineCurve,
        }),
        ...(split
          ? [
              lineY(points, {
                id: `series-${line.key}-running`,
                x: "time",
                y: point => point.values?.[line.key] ?? 0,
                stroke: line.color,
                strokeWidth: 2,
                strokeDasharray: "4 4",
                curve: split.running,
              }),
            ]
          : []),
      ]),
      ...(lone && compared && !asBars
        ? [
            dot(points, {
              id: "previous-lone",
              x: "time",
              y: point => point.previous,
              r: LONE_POINT_RADIUS,
              fill: color,
              fillOpacity: 0.7,
            }),
          ]
        : []),
      ...(lone && !asBars && !multi
        ? [
            dot(points, {
              id: "value-lone",
              x: "time",
              y: "value",
              r: LONE_POINT_RADIUS,
              fill: color,
            }),
          ]
        : []),
      ...(lone
        ? lines.map(line =>
            dot(points, {
              id: `series-${line.key}-lone`,
              x: "time",
              y: point => point.values?.[line.key] ?? 0,
              r: LONE_POINT_RADIUS,
              fill: line.color,
            }),
          )
        : []),
      focusGuide(lines, color, asBars),
    ],
    controls: bucketed.size
      ? [noteMarkers([...bucketed.keys()], asBars ? 0 : low, asBars ? "bar" : "y", noteColor)]
      : [],
    scales: {
      x: {
        scale: scaleLinear().domain(timeDomain),
        axis: {
          motion: false,
          line: false,
          ticks: {
            values: xTicks,
            size: 0,
            padding: 12,
            format: (time: number) => labels.get(time) ?? "",
          },
          tickLabels: {
            fontSize: TICK_FONT_SIZE,
            opacity: 1,
            thin: false,
            // Align the outer labels inward where the plot has no inset.
            anchor: ({ value }) => {
              if (value === first && !insetLeft) return "start"
              return value === last && !insetRight ? "end" : "middle"
            },
            dx: ({ value }) => {
              if (value === first && !insetLeft) return -reach
              return value === last && !insetRight ? reach : 0
            },
          },
        },
      },
      y: {
        scale: scaleLinear().domain([lineLow, top > low ? top : low + 1]),
        side: "right",
        grid: asBars ? false : GRID,
        axis: asBars
          ? false
          : {
              motion: false,
              line: false,
              ticks: {
                values: lineTicks,
                size: 0,
                padding: 0,
                format: hideValueAxis ? formatNoTick : formatLineTick,
              },
              tickLabels: {
                fontSize: TICK_FONT_SIZE,
                opacity: 1,
                anchor: "end",
                dy: -LABEL_RISE,
                thin: false,
              },
            },
      },
      ...(hasBars && {
        bar: {
          channel: "y" as const,
          scale: scaleLinear().domain([barLow, barTop]),
          side: asBars ? ("right" as const) : ("left" as const),
          grid: asBars ? GRID : false,
          axis: {
            motion: false,
            line: false,
            ticks: {
              values: barTicks,
              size: 0,
              padding: 0,
              format: hideValueAxis ? formatNoTick : formatBarTick,
            },
            tickLabels: {
              fontSize: TICK_FONT_SIZE,
              opacity: 1,
              anchor: asBars ? ("end" as const) : ("start" as const),
              dy: -LABEL_RISE,
              thin: false,
            },
          },
        },
      }),
    },
    gradients: [
      {
        id: "fill",
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 1,
        stops: AREA_FADE.map(stop => ({ ...stop, color })),
      },
    ],
    theme: {
      foreground: "var(--color-ink)",
      muted: "var(--color-ink-muted)",
      grid: "var(--color-edge)",
      background: "transparent",
    },
    margin: { top: PLOT_TOP, right: 0, bottom: DATE_AXIS_HEIGHT, left: 0 },
    focus: "group-x",
    maxFocusDistance: Number.POSITIVE_INFINITY,
    focusRing: false,
    tooltip: {
      use: syncedTooltip,
      // A portal keeps long notes visible outside the card.
      portal,
      sticky: false,
      motion: false,
      anchor: { x: "value", y: "plot-top" },
      placement: ["bottom-right", "bottom-left"],
      offset: 12,
    },
  })

  return (
    <div
      ref={setElement}
      className={cn(
        "flex flex-col [--chart-rule:color-mix(in_oklab,var(--color-ink)_25%,transparent)]",
        onPointClick && "cursor-pointer active:[--chart-rule:var(--color-ink-secondary)]",
        className,
      )}
      {...props}
      onPointerUp={onLift}
      onPointerCancel={onLift}
    >
      {multi && <SeriesLegend series={lines} totals={totals} formatValue={formatValue} />}
      <svg aria-hidden className="absolute size-0">
        <defs>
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
      </svg>
      {/* Allow markers at the plot edges to extend into the card padding. */}
      {plotted ? (
        <RendererChart
          definition={definition}
          renderer={RENDERER}
          ariaLabel={accessibleName ?? label}
          height={PLOT_HEIGHT}
          className={cn(
            // Keep vertical scrolling available during horizontal scrubbing.
            "w-full touch-pan-y text-xs [&_svg]:overflow-visible",
            // The guide and tooltip identify the focused bucket.
            "[&_svg]:outline-none",
            "[&_[data-ts-key^=bar-tick-label]]:tabular-nums [&_[data-ts-key^=y-tick-label]]:tabular-nums",
            // Outline labels against any bars or lines behind them.
            "[&_[data-ts-key^=bar-tick-label]]:stroke-surface [&_[data-ts-key^=bar-tick-label]]:stroke-3 [&_[data-ts-key^=bar-tick-label]]:[paint-order:stroke] [&_[data-ts-key^=y-tick-label]]:stroke-surface [&_[data-ts-key^=y-tick-label]]:stroke-3 [&_[data-ts-key^=y-tick-label]]:[paint-order:stroke]",
            "[--ts-chart-tooltip-background:transparent] [--ts-chart-tooltip-border:none] [--ts-chart-tooltip-max-width:none] [--ts-chart-tooltip-padding:0] [--ts-chart-tooltip-shadow:none]",
          )}
          onRender={({ surface }) => {
            if (!bucketed.size) return
            // TanStack appends the guide on first focus and after each chart render.
            // Create it hidden up front so the notes stay above it without work on hover.
            const svg = surface.element
            const selector = "[data-ts-focus-guide-layer=over]"
            if (!svg.querySelector(selector)) surface.paintFocus(null)
            const guide = svg.querySelector(selector)
            const diamonds = svg.querySelector("[data-ts-key=notes]")
            if (guide && diamonds) svg.querySelector(".ts-chart__marks")?.after(guide, diamonds)
          }}
          onSelect={point => {
            dismissAfterTouch()
            if (!point || !onPointClick) return
            onPointClick(point.datum.date, new Date(point.datum.end))
          }}
          renderTooltipBody={({ primaryPoint, dismiss }) => {
            dismissTooltip.current = dismiss
            const point = primaryPoint?.datum
            if (!point) return null
            return (
              <ChartTooltipContent
                title={formatTooltipDate(point.date)}
                items={tooltipItems(point)}
                details={point.details}
                className="min-w-48 max-w-56"
                footer={
                  <NotesFooter
                    notes={point.notes}
                    bucket={point.time}
                    end={point.end}
                    hint={onPointClick ? pointClickHint : undefined}
                    color={noteColor}
                    formatDate={formatNoteDate}
                  />
                }
              />
            )
          }}
        />
      ) : (
        <div className="w-full" style={{ height: PLOT_HEIGHT }} />
      )}
    </div>
  )
}
