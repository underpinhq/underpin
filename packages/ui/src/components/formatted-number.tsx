export type NumberFormat = Intl.NumberFormatOptions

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
 * A formatted number, rendered as plain text.
 */
export function FormattedNumber({
  value,
  format,
  prefix = "",
  suffix = "",
  locales,
}: FormattedNumberProps) {
  if (typeof value === "string") return value
  return `${prefix}${value.toLocaleString(locales, format)}${suffix}`
}
