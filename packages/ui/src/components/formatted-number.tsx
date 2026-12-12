import { memo } from "react"

export type NumberFormat = (value: number) => string

interface FormattedNumberProps {
  value: number | string
  /** Defaults to the unformatted number. */
  format?: NumberFormat
  prefix?: string
  suffix?: string
}

/** Formats numbers as plain text. Strings bypass the formatter, prefix and suffix. */
export const FormattedNumber = memo(function FormattedNumber({
  value,
  format,
  prefix = "",
  suffix = "",
}: FormattedNumberProps) {
  if (typeof value === "string") return value
  return `${prefix}${format ? format(value) : String(value)}${suffix}`
})
