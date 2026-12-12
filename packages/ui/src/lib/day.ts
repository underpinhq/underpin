import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS } from "@underpin/utils"
import { isDevelopment } from "./env"
import { assertInstant, DAY_KEY } from "./instant"
import { dateFormat, numberFormat, relativeFormat } from "./intl"

/**
 * Parses `YYYY-MM-DD` at local midnight. Direct string parsing uses UTC and can shift the date
 * west of Greenwich.
 */
export function dayToDate(day: string | undefined): Date | undefined {
  const [year, month, date] = (day ?? "").split("-").map(Number)
  return year && month && date ? new Date(year, month - 1, date) : undefined
}

/** Formats the local calendar date as `YYYY-MM-DD`. */
export function dateToDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

export interface MomentFormatOptions {
  /** BCP 47 language tag. Defaults to the user’s locale. */
  locale?: string
  /** IANA time zone such as `Europe/Warsaw`. Defaults to the user’s zone. */
  timeZone?: string
  /** Use `h23` for a 24-hour clock or `h12` for AM and PM. Defaults to the locale’s convention. */
  hourCycle?: Intl.DateTimeFormatOptions["hourCycle"]
}

/** Controls unit length, for example “3 hours ago”, “3 hr. ago” or “3h ago”. */
export type AgoStyle = "long" | "short" | "narrow"

export interface AgoFormatOptions {
  /** Defaults to the user’s locale. */
  locale?: string
  /** Defaults to the current time. */
  now?: Date
  /** Defaults to `long`. */
  style?: AgoStyle
}

export interface DayAgoFormatOptions {
  /** Defaults to the user’s locale. */
  locale?: string
  /** Local date in `YYYY-MM-DD` format. Defaults to today. */
  today?: string
  /** Defaults to `long`. */
  style?: AgoStyle
}

export interface ZonedStamp {
  /** Time zone label such as `UTC` or `GMT+2`. */
  label: string
  date: string
  clock: string
}

const NOW_MS = 10 * SECOND_MS

function countDays(from: string, to: string) {
  if (isDevelopment() && !(DAY_KEY.test(from) && DAY_KEY.test(to))) {
    throw new Error(`Expected two "YYYY-MM-DD" days, got "${from}" and "${to}".`)
  }
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)
}

function pickAgoUnit(elapsed: number): [number, Intl.RelativeTimeFormatUnit] {
  const seconds = Math.round(elapsed / SECOND_MS)
  if (Math.abs(seconds) < 60) return [seconds, "second"]
  const minutes = Math.round(elapsed / MINUTE_MS)
  if (Math.abs(minutes) < 60) return [minutes, "minute"]
  const hours = Math.round(elapsed / HOUR_MS)
  if (Math.abs(hours) < 24) return [hours, "hour"]
  const days = Math.round(elapsed / DAY_MS)
  if (Math.abs(days) < 30) return [days, "day"]
  const months = Math.round(elapsed / (DAY_MS * 30.4375))
  if (Math.abs(months) < 12) return [months, "month"]
  return [Math.round(elapsed / (DAY_MS * 365.25)), "year"]
}

/**
 * Formats an instant relative to now. Differences under ten seconds read as “now”. Use
 * `formatDayAgo` for a calendar date.
 */
export function formatAgo(
  date: Date | string,
  { locale, now = new Date(), style = "long" }: AgoFormatOptions = {},
) {
  assertInstant(date)
  const elapsed = new Date(date).getTime() - now.getTime()

  if (Math.abs(elapsed) < NOW_MS) {
    return relativeFormat(locale, { numeric: "auto", style }).format(0, "second")
  }

  const [value, unit] = pickAgoUnit(elapsed)
  return relativeFormat(locale, { numeric: "always", style }).format(value, unit)
}

/** Returns a short age such as “3m”. Future times and ages under ten seconds read as “now”. */
export function formatAge(
  date: Date | string,
  { locale, now = new Date() }: Omit<AgoFormatOptions, "style"> = {},
) {
  assertInstant(date)
  const elapsed = now.getTime() - new Date(date).getTime()

  if (elapsed < NOW_MS) {
    return relativeFormat(locale, { numeric: "auto" }).format(0, "second")
  }

  const [value, unit] = pickAgoUnit(elapsed)
  return numberFormat(locale, { style: "unit", unit, unitDisplay: "narrow" }).format(value)
}

/** Formats `YYYY-MM-DD` relative to the local calendar day, for example “yesterday”. */
export function formatDayAgo(
  day: string,
  { locale, today = dateToDay(new Date()), style = "long" }: DayAgoFormatOptions = {},
) {
  return relativeFormat(locale, { numeric: "auto", style }).format(countDays(today, day), "day")
}

/** Returns the absolute difference in calendar days, for example “3 days”. */
export function formatDaysAway(
  day: string,
  { locale, today = dateToDay(new Date()), style = "long" }: DayAgoFormatOptions = {},
) {
  return numberFormat(locale, { style: "unit", unit: "day", unitDisplay: style }).format(
    Math.abs(countDays(today, day)),
  )
}

/** Formats the localised date and time together. */
export function formatMoment(
  date: Date | string,
  { locale, timeZone, hourCycle }: MomentFormatOptions = {},
) {
  return dateFormat(locale, {
    dateStyle: "long",
    timeStyle: "short",
    timeZone,
    hourCycle,
  }).format(new Date(date))
}

// Clamp to the last day when the new month is shorter.
function addMonths(date: Date, months: number) {
  const moved = new Date(date)
  const day = moved.getDate()
  moved.setDate(1)
  moved.setMonth(moved.getMonth() + months)
  const lastDay = new Date(moved.getFullYear(), moved.getMonth() + 1, 0).getDate()
  moved.setDate(Math.min(day, lastDay))
  return moved
}

function countMonths(start: Date, end: Date) {
  let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth())
  if (addMonths(start, months) > end) months--
  return months
}

function startOfDay(instant: Date) {
  return new Date(instant.getFullYear(), instant.getMonth(), instant.getDate()).getTime()
}

const SPAN_UNITS = [
  ["year", "years"],
  ["month", "months"],
  ["day", "days"],
  ["hour", "hours"],
  ["minute", "minutes"],
  ["second", "seconds"],
] as const

/**
 * Returns up to three nonzero units in English, counting calendar years and months. Future times
 * and ages under a second read as “just now”.
 */
export function formatExactAgo(
  date: Date | string,
  { now = new Date() }: Pick<AgoFormatOptions, "now"> = {},
) {
  const start = new Date(date)
  if (now.getTime() - start.getTime() < SECOND_MS) return "just now"

  const months = countMonths(start, now)
  // Count calendar days across daylight saving changes before computing leftover hours.
  const cursor = addMonths(start, months)
  let days = Math.round((startOfDay(now) - startOfDay(cursor)) / DAY_MS)
  cursor.setDate(cursor.getDate() + days)
  if (cursor > now) {
    days--
    cursor.setDate(cursor.getDate() - 1)
  }
  let rest = now.getTime() - cursor.getTime()
  const hours = Math.floor(rest / HOUR_MS)
  rest -= hours * HOUR_MS
  const minutes = Math.floor(rest / MINUTE_MS)
  rest -= minutes * MINUTE_MS
  const counts = [
    Math.floor(months / 12),
    months % 12,
    days,
    hours,
    minutes,
    Math.floor(rest / SECOND_MS),
  ]

  const parts = SPAN_UNITS.flatMap(([one, many], index) => {
    const count = counts[index] ?? 0
    return count ? [`${count} ${count === 1 ? one : many}`] : []
  })

  return `${parts.slice(0, 3).join(", ")} ago`
}

function formatZoneLabel(instant: Date, timeZone: string, locale?: string) {
  const parts = dateFormat(locale, {
    timeZoneName: "shortOffset",
    timeZone,
  }).formatToParts(instant)
  return parts.find(part => part.type === "timeZoneName")?.value ?? timeZone
}

/** Shows UTC, the supplied time zone and the user’s local time. Skips duplicate readings. */
export function formatZonedStamps(
  date: Date | string,
  { locale, timeZone, hourCycle }: MomentFormatOptions = {},
): ZonedStamp[] {
  const instant = new Date(date)
  const reader = dateFormat(undefined).resolvedOptions().timeZone
  const zones = [
    { label: "UTC", timeZone: "UTC" },
    ...(timeZone ? [{ label: formatZoneLabel(instant, timeZone, locale), timeZone }] : []),
    { label: formatZoneLabel(instant, reader, locale), timeZone: reader },
  ]

  const stamps: ZonedStamp[] = []
  for (const zone of zones) {
    const stamp = {
      label: zone.label,
      date: dateFormat(locale, {
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: zone.timeZone,
      }).format(instant),
      clock: dateFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle,
        timeZone: zone.timeZone,
      }).format(instant),
    }
    if (!stamps.some(seen => seen.date === stamp.date && seen.clock === stamp.clock)) {
      stamps.push(stamp)
    }
  }

  return stamps
}
