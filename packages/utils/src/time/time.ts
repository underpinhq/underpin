import { compact } from "../array/array.js"
import { createBoundedCache, serializeOptions } from "../internal/cache.js"

/** Numeric timestamps use milliseconds since the Unix epoch. */
export type Timestamp = string | number | Date

/**
 * Defaults to `en-US` and the runtime's time zone. Set `timeZone` explicitly
 * to keep server and browser output consistent.
 */
export type FormatDateOptions = Intl.DateTimeFormatOptions & { locale?: string }

const DEFAULT_LOCALE = "en-US"

// Intl.DateTimeFormat throws if dateStyle or timeStyle accompanies individual fields.
const FIELD_OPTIONS = [
  "weekday",
  "era",
  "year",
  "month",
  "day",
  "dayPeriod",
  "hour",
  "minute",
  "second",
  "fractionalSecondDigits",
  "timeZoneName",
] as const

const getCachedFormatter = /* @__PURE__ */ createBoundedCache<Intl.DateTimeFormat>()

function getFormatter(
  { locale = DEFAULT_LOCALE, ...options }: FormatDateOptions,
  defaults: Pick<Intl.DateTimeFormatOptions, "dateStyle" | "timeStyle">,
) {
  if (!FIELD_OPTIONS.some(key => options[key] !== undefined)) {
    options.dateStyle ??= defaults.dateStyle
    options.timeStyle ??= defaults.timeStyle
  }

  return getCachedFormatter(
    `${locale}:${serializeOptions(options)}`,
    () => new Intl.DateTimeFormat(locale, options),
  )
}

/**
 * Defaults to a medium date unless you select individual fields.
 * @example
 * formatDate("2026-10-05", { dateStyle: "long", locale: "en-GB", timeZone: "UTC" }) // "5 October 2026"
 */
export function formatDate(timestamp: Timestamp, options: FormatDateOptions = {}): string {
  return getFormatter(options, { dateStyle: "medium" }).format(new Date(timestamp))
}

/**
 * Defaults to a short time unless you select individual fields.
 * @example
 * formatTime("2026-10-05T23:30:00Z", { timeZone: "UTC", hourCycle: "h23" }) // "23:30"
 */
export function formatTime(timestamp: Timestamp, options: FormatDateOptions = {}): string {
  return getFormatter(options, { timeStyle: "short" }).format(new Date(timestamp))
}

/**
 * Defaults to a medium date and short time unless you select individual fields.
 * @example
 * formatDateTime("2026-10-05T23:30:00Z", { timeZone: "UTC" }) // "Oct 5, 2026 at 11:30 PM"
 */
export function formatDateTime(timestamp: Timestamp, options: FormatDateOptions = {}): string {
  return getFormatter(options, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(timestamp),
  )
}

/**
 * Defaults to medium dates unless you select individual fields.
 * @example
 * formatDateRange("2026-10-05", "2026-10-09", { timeZone: "UTC" }) // "Oct 5 – 9, 2026"
 */
export function formatDateRange(
  start: Timestamp,
  end: Timestamp,
  options: FormatDateOptions = {},
): string {
  return getFormatter(options, { dateStyle: "medium" }).formatRange(new Date(start), new Date(end))
}

/** Rounds reading time up to whole minutes at 265 words per minute by default. */
export function getReadTime(content: string | null, wpm = 265): number {
  if (!content) return 0

  const words = compact(content.split(/\s+/)).length
  return Math.ceil(words / wpm)
}

export const SECOND_MS = 1000

export const MINUTE_MS = 60_000

export const HOUR_MS = 3_600_000

/** A fixed 24 hours. Local calendar days can vary across daylight saving changes. */
export const DAY_MS = 86_400_000

export const MINUTE_SECONDS = 60

export const HOUR_SECONDS = 3600

export const DAY_SECONDS = 86_400

/** Converts Unix seconds, as used by Stripe and JWTs, to a date. */
export function fromUnix(seconds: number): Date {
  return new Date(seconds * 1000)
}

/** Rounds down to whole Unix seconds. Numeric input uses milliseconds. */
export function toUnix(timestamp: Timestamp): number {
  return Math.floor(new Date(timestamp).getTime() / 1000)
}

/** Returns the UTC calendar day as `YYYY-MM-DD`. Use {@link dayIn} for other zones. */
export function dayKey(timestamp: Timestamp): string {
  return new Date(timestamp).toISOString().slice(0, 10)
}

/**
 * Shifts a `YYYY-MM-DD` key by whole days. Negative values move backward.
 * @example
 * shiftDayKey("2026-12-31", 1) // "2027-01-01"
 */
export function shiftDayKey(day: string, days: number): string {
  return dayKey(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS)
}

const getCachedDayFormatter = /* @__PURE__ */ createBoundedCache<Intl.DateTimeFormat>()

/**
 * Returns `YYYY-MM-DD` in the given IANA time zone.
 * @example
 * dayIn("2026-10-05T23:30:00Z", "Asia/Tokyo") // "2026-10-06"
 */
export function dayIn(timestamp: Timestamp, timeZone: string): string {
  const formatter = getCachedDayFormatter(
    timeZone,
    () =>
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }),
  )
  const parts = formatter.formatToParts(new Date(timestamp))
  const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${year}-${month}-${day}`
}
