import { createBoundedCache } from "./cache.js"

const getCachedFormatter = /* @__PURE__ */ createBoundedCache<Intl.NumberFormat>()

/**
 * Uses fixed decimal places without grouping. Whole results lose their fraction,
 * rounded zero loses its sign and negative precision counts as zero.
 */
export function formatToDecimals(number: number, precision = 0): string {
  // `Intl.NumberFormat` renders Infinity as "∞", so non-finite values keep their plain form.
  if (!Number.isFinite(number)) return String(number)

  const digits = Math.max(0, precision)

  const formatter = getCachedFormatter(
    String(digits),
    () =>
      new Intl.NumberFormat("en-US", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        useGrouping: false,
        trailingZeroDisplay: "stripIfInteger",
        signDisplay: "negative",
      }),
  )

  return formatter.format(number)
}
