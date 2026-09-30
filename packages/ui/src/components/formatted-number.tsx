import { memo } from "react"

export type NumberFormat = Intl.NumberFormatOptions

/**
 * One formatter per options object, which callers pass as a shared constant. Building the
 * formatter is the costly part, and `toLocaleString` with options builds a new one each call.
 */
const FORMATTERS = new WeakMap<NumberFormat, Intl.NumberFormat>()

function formatNumber(value: number, format?: NumberFormat, locales?: Intl.LocalesArgument) {
  if (!format || locales !== undefined) return value.toLocaleString(locales, format)
  const cached = FORMATTERS.get(format)
  if (cached) return cached.format(value)
  const formatter = new Intl.NumberFormat(undefined, format)
  FORMATTERS.set(format, formatter)
  return formatter.format(value)
}

interface FormattedNumberProps {
  /**
   * Strings (empty-value dashes like "—") render as-is.
   */
  value: number | string
  format?: NumberFormat
  prefix?: string
  suffix?: string
  locales?: Intl.LocalesArgument
}

/**
 * A formatted number, rendered as plain text. Memoised: a board renders hundreds of these, and
 * most keep their value from one render to the next.
 */
export const FormattedNumber = memo(function FormattedNumber({
  value,
  format,
  prefix = "",
  suffix = "",
  locales,
}: FormattedNumberProps) {
  if (typeof value === "string") return value
  return `${prefix}${formatNumber(value, format, locales)}${suffix}`
})
