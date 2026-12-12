import { createBoundedCache, serializeOptions } from "../internal/cache.js"
import { formatToDecimals } from "../internal/decimals.js"

export type FormatNumberOptions = Intl.NumberFormatOptions & { locale?: string }

const getCachedFormatter = /* @__PURE__ */ createBoundedCache<Intl.NumberFormat>()

/** Reuses an `Intl.NumberFormat` for each locale and set of options. Defaults to `en-US`. */
export function formatNumber(
  number: number,
  { locale = "en-US", ...options }: FormatNumberOptions = {},
): string {
  const formatter = getCachedFormatter(
    `${locale}:${serializeOptions(options)}`,
    () => new Intl.NumberFormat(locale, options),
  )

  return formatter.format(number)
}

/**
 * Defaults to USD, narrow symbols and no decimal places for whole amounts
 * (e.g. `$1,000` and `$1,000.50`). Accepts the same options as {@link formatNumber}.
 */
export function formatCurrency(
  amount: number,
  { currency = "USD", ...options }: FormatNumberOptions = {},
): string {
  return formatNumber(amount, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    trailingZeroDisplay: "stripIfInteger",
    ...options,
  })
}

/**
 * Assumes a monthly amount unless `interval` is `year`, which divides the amount by 12.
 * Shows two decimal places for fractional amounts.
 */
export function formatIntervalAmount(amount: number, interval: "month" | "year" = "month"): string {
  return formatToDecimals(amount / (interval === "year" ? 12 : 1), 2)
}

const getCachedExponent = /* @__PURE__ */ createBoundedCache<number>()

/** Decimal places for an ISO 4217 currency, such as 2 for USD, 0 for JPY or 3 for KWD. */
export function currencyExponent(currency: string): number {
  return getCachedExponent(currency, () => {
    const { maximumFractionDigits } = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).resolvedOptions()

    // ISO 4217 itself falls back to 2 for a currency without an explicit exponent.
    return maximumFractionDigits ?? 2
  })
}

/**
 * Returns the number of minor units per major unit, such as 100 cents per dollar.
 * @example
 * 12_950 / minorUnits("USD") // 129.5
 */
export function minorUnits(currency: string): number {
  return 10 ** currencyExponent(currency)
}

// Initialize lazily to keep imports free of side effects.
let pluralRules: Intl.PluralRules | undefined

/**
 * Returns just the English word or phrase. Fractions take the plural.
 * The plural defaults to `one` plus "s".
 * @example
 * pluralize(1, "ad") // "ad"
 * pluralize(3, "ad was", "ads were") // "ads were"
 */
export function pluralize(count: number, one: string, other: string = `${one}s`): string {
  pluralRules ??= new Intl.PluralRules("en")

  return pluralRules.select(count) === "one" ? one : other
}

/** Combines {@link formatNumber} and {@link pluralize}, as in "1,204 ads". */
export function formatCount(count: number, one: string, other?: string): string {
  return `${formatNumber(count)} ${pluralize(count, one, other)}`
}
