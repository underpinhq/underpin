import { sumBy } from "@underpin/utils"

export interface TimeSeriesSeries {
  key: string
  label: string
  /** Defaults to `SERIES_COLORS` in series order. */
  color?: string
}

export const SERIES_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
]

export interface TimeSeriesPoint {
  date: Date
  value: number
  /** Comparison value for the same bucket, shown as a dashed line. */
  previous?: number
  /**
   * Bars use a separate left axis and appear when any value is nonzero. Negative values extend
   * below zero in `outlineColor`.
   */
  bar?: number
  /**
   * Stacks a loss such as refunds above a nonnegative bar. Positive losses also appear in the
   * tooltip.
   */
  outline?: number
  /** One value per `TimeSeriesSeries.key`. */
  values?: Record<string, number>
  /** Marks an incomplete bucket at either end of the range with a dashed line or outlined bar. */
  partial?: boolean
  /** Formatted values shown only in the tooltip. */
  details?: { label: string; value: string }[]
}

export interface TimeSeriesNote {
  date: Date
  text: string
  author?: string
}

export const AREA_FADE = [
  { offset: 0.05, opacity: 0.25 },
  { offset: 0.95, opacity: 0.01 },
] as const

export function countRunning(data: Pick<TimeSeriesPoint, "partial">[]): number {
  let count = 0
  while (count < data.length && data[data.length - 1 - count]?.partial) count += 1
  return count
}

/** Excludes running buckets at the end of the series. */
export function countPartialStart(data: Pick<TimeSeriesPoint, "partial">[]): number {
  const limit = data.length - countRunning(data)
  let count = 0
  while (count < limit && data[count]?.partial) count += 1
  return count
}

/** Sums a series for the legend, counting missing values as zero. */
export function seriesTotal(data: TimeSeriesPoint[], key: string): number {
  return sumBy(data, point => point.values?.[key] ?? 0)
}

const PLAIN_STEPS = [1, 2, 5, 10]

const FINE_STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]

function roundStep(raw: number, ladder: number[], integer: boolean): number {
  const power = 10 ** Math.floor(Math.log10(raw))
  return (
    ladder
      .map(unit => unit * power)
      .find(unit => unit >= raw && (!integer || Number.isInteger(unit))) ?? raw
  )
}

// Keep the interval count fixed so switching the line metric never rescales the bars.
const GRID_INTERVALS = 4

function ticksOf(step: number): number[] {
  // Avoid floating-point artefacts such as `0.30000000000000004` for a 0.1 step.
  return Array.from({ length: GRID_INTERVALS + 1 }, (_, index) =>
    Number((step * index).toPrecision(12)),
  )
}

/**
 * Chooses round ticks from zero, preferring distinct formatted labels and at least 75% scale
 * coverage. Empty series use 0–4.
 */
export function niceTicks(
  max: number,
  { integer = false, format }: { integer?: boolean; format?: (value: number) => string } = {},
): number[] {
  if (!(max > 0)) return ticksOf(1)

  function scaleOn(ladder: number[]) {
    const step = roundStep(max / GRID_INTERVALS, ladder, integer)
    return { top: step * GRID_INTERVALS, ticks: ticksOf(step) }
  }
  const plain = scaleOn(PLAIN_STEPS)
  const readable = [plain, scaleOn(FINE_STEPS)].filter(
    scale => !format || new Set(scale.ticks.map(format)).size === scale.ticks.length,
  )
  // Prefer the plain scale when all candidates repeat labels.
  const fallback = readable[0] ?? plain

  return readable.find(scale => max >= scale.top * 0.75)?.ticks ?? fallback.ticks
}

/** How many grid intervals the scale needs below its lowest line to reach down to `min`. */
export function countStepsBelow(ticks: number[], min: number): number {
  const [first = 0, second = 1] = ticks
  const step = second - first
  if (!(min < first) || !(step > 0)) return 0
  return Math.ceil(Number(((first - min) / step).toPrecision(12)))
}

/** The grid lines continued `steps` intervals below the lowest one, at the same spacing. */
export function extendTicksBelow(ticks: number[], steps: number): number[] {
  const [first = 0, second = 1] = ticks
  const step = second - first
  const below = Array.from({ length: steps }, (_, index) =>
    Number((first - step * (steps - index)).toPrecision(12)),
  )
  return [...below, ...ticks]
}

/** Grid lines over a fixed scale (a rate pinned to `[0, 100]`), in equal intervals. */
export function domainTicks([low, high]: [number, number]): number[] {
  return ticksOf((high - low) / GRID_INTERVALS).map(value => low + value)
}

/** Picks evenly spaced buckets from the first. Omits the last bucket if it falls between ticks. */
export function pickTicks(times: number[], count: number): number[] {
  const total = times.length
  if (total <= count) return times
  const step = Math.ceil((total - 1) / (count - 1))
  return times.filter((_, index) => index % step === 0)
}

const MAX_UPCOMING = 2000

/**
 * Lists bucket starts from `from` up to but excluding `until`. Stops at 2,000 or when `next` fails
 * to advance.
 */
export function listUpcoming(from: number, until: number, next: (time: number) => number) {
  const upcoming: number[] = []
  let time = from
  while (time < until && upcoming.length < MAX_UPCOMING) {
    upcoming.push(time)
    const following = next(time)
    if (!(following > time)) break
    time = following
  }
  return upcoming
}

/**
 * Groups notes by ascending bucket start. Pass `end` for unequal widths, such as calendar months.
 * Otherwise the final bucket uses the preceding width, and a lone bucket accepts only exact
 * matches.
 */
export function bucketNotes(
  times: number[],
  notes: TimeSeriesNote[],
  endOfLast?: number,
): Map<number, TimeSeriesNote[]> {
  const bucketed = new Map<number, TimeSeriesNote[]>()
  const count = times.length
  const first = times[0]
  const last = times[count - 1]
  if (first === undefined || last === undefined) return bucketed

  const before = times[count - 2]
  const end = endOfLast ?? (before === undefined ? last : last + (last - before))

  for (const note of notes) {
    const time = note.date.getTime()
    if (time < first || (end === last ? time !== last : time >= end)) continue

    let low = 0
    let high = count - 1
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if ((times[middle] ?? Number.POSITIVE_INFINITY) <= time) low = middle
      else high = middle - 1
    }

    const start = times[low] ?? first
    const existing = bucketed.get(start)
    if (existing) existing.push(note)
    else bucketed.set(start, [note])
  }

  return bucketed
}
