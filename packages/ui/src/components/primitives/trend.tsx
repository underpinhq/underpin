import { clamp, preciseRound } from "@underpin/utils"
import type { ComponentProps } from "react"
import { ApproximatelyEqualIcon, ArrowDownIcon, ArrowUpIcon } from "../../lib/icons"
import { numberFormat } from "../../lib/intl"
import { cn } from "../../lib/variants"

export interface TrendProps extends Omit<ComponentProps<"span">, "children"> {
  /** Pass a fraction such as `0.06` for a 6% increase. */
  change: number
  /** Set when a decrease is favourable, such as a lower refund rate. */
  invert?: boolean
  /**
   * Decimal places in the percentage. Defaults to zero and also controls the direction indicator.
   */
  precision?: number
  /** Receives the absolute change as an unrounded fraction. */
  format?: (magnitude: number) => string
  locale?: string
  /** Hides a change that rounds to zero. */
  hideZero?: boolean
}

// For large changes, show the ratio to the original value as a multiplier.
function formatChange(magnitude: number, precision: number, locale?: string) {
  if (magnitude < 10) {
    return numberFormat(locale, { style: "percent", maximumFractionDigits: precision }).format(
      magnitude,
    )
  }

  const multiplier = 1 + magnitude
  const digits = multiplier < 100 ? 1 : 0
  const figure = numberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: digits,
  }).format(multiplier)
  return `${figure}×`
}

/** Shows the direction and size of a change. Non-finite changes render nothing. */
export function Trend({
  change,
  invert,
  precision = 0,
  format,
  locale,
  hideZero,
  className,
  ...props
}: TrendProps) {
  if (!Number.isFinite(change)) return null

  const digits = Number.isFinite(precision) ? clamp(Math.trunc(precision), 0, 20) : 0
  // Match the percentage formatter so a rounded zero never gets a directional arrow.
  const rounded = preciseRound(change, digits + 2)
  if (hideZero && rounded === 0) return null

  const good = invert ? rounded < 0 : rounded > 0
  const tone = rounded === 0 ? "text-ink" : good ? "text-success-ink" : "text-danger-ink"
  const Glyph = rounded === 0 ? ApproximatelyEqualIcon : rounded > 0 ? ArrowUpIcon : ArrowDownIcon
  const label = rounded === 0 ? "No change" : rounded > 0 ? "Up" : "Down"

  return (
    <span className={cn("whitespace-nowrap font-medium", tone, className)} {...props}>
      {/* The icon alone communicates direction, so screen readers need its label. */}
      <Glyph
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="img"
        aria-hidden={false}
        aria-label={label}
        strokeWidth={2}
        className="mr-[0.1em] inline-block size-[1em] align-[-0.15em]"
      />
      {format ? format(Math.abs(change)) : formatChange(Math.abs(rounded), digits, locale)}
    </span>
  )
}
