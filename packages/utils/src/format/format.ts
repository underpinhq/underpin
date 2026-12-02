/**
 * Utility functions for formatting data.
 */
import { createBoundedCache, serializeOptions } from "../internal/cache.js"
import { formatToDecimals } from "../internal/decimals.js"

/** Any `Intl.NumberFormat` option, plus a `locale` shortcut. */
export type FormatNumberOptions = Intl.NumberFormatOptions & { locale?: string }

const getCachedFormatter = /* @__PURE__ */ createBoundedCache<Intl.NumberFormat>()

/**
 * Formats a number using `Intl.NumberFormat`.
 * Formatter instances are cached by locale and options.
 * @param number - The number to format.
 * @param options - Any `Intl.NumberFormat` option, plus a `locale` (defaults to 'en-US').
 * @returns The formatted number as a string.
 */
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
 * Formats a number as currency, building on {@link formatNumber}.
 * Uses the narrow currency symbol (e.g. `$` not `US$`) and strips trailing zero
 * fractions for whole amounts (e.g. `$1,000` not `$1,000.00`).
 * @param amount - The amount of money to format.
 * @param options - Any `Intl.NumberFormat` option, plus a `locale`. `currency` defaults to 'USD'.
 * @returns The formatted currency string.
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
 * Formats the monthly equivalent of an amount, to 2 decimal places.
 * A yearly amount is divided by 12. A monthly amount is formatted as is.
 * @param amount - The amount of money for the interval.
 * @param interval - The interval the amount covers, either 'month' or 'year'. Defaults to 'month'.
 * @returns The formatted monthly amount, for example "83.33" for 1000 per year.
 */
export function formatIntervalAmount(amount: number, interval: "month" | "year" = "month"): string {
  return formatToDecimals(amount / (interval === "year" ? 12 : 1), 2)
}

const getCachedExponent = /* @__PURE__ */ createBoundedCache<number>()

/**
 * Gets a currency's minor-unit exponent (USD 2, JPY 0, KWD 3) from the runtime's ISO 4217 data.
 * Useful when amounts are stored in minor units, such as cents.
 * @param currency - The ISO 4217 currency code.
 * @returns The number of decimal places the currency uses.
 */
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
 * Gets how many minor units make one major unit of a currency.
 * @param currency - The ISO 4217 currency code.
 * @returns The divisor: 100 for USD, 1 for JPY, 1000 for KWD.
 * @example
 * 12_950 / minorUnits("USD") // 129.5
 */
export function minorUnits(currency: string): number {
  return 10 ** currencyExponent(currency)
}

// The words passed in are English, so the plural rules stay English whatever the reader's locale.
// Created on first use, so importing the module has no side effects.
let pluralRules: Intl.PluralRules | undefined

/**
 * Picks the singular or plural form of a word for a count, using English plural rules.
 * @param count - The count the word describes. A fractional count takes the plural ("1.5 ads").
 * @param one - The singular form.
 * @param other - The plural form. Defaults to `one` followed by "s".
 * @returns The word only, without the count.
 * @example
 * pluralize(1, "ad") // "ad"
 * pluralize(3, "ad was", "ads were") // "ads were"
 */
export function pluralize(count: number, one: string, other: string = `${one}s`): string {
  pluralRules ??= new Intl.PluralRules("en")

  return pluralRules.select(count) === "one" ? one : other
}

/**
 * Formats a count with {@link formatNumber}, followed by the matching form of a word.
 * @param count - The count to format.
 * @param one - The singular form.
 * @param other - The plural form. Defaults to `one` followed by "s".
 * @returns The formatted count and word, for example "1,204 ads" or "1 ad".
 */
export function formatCount(count: number, one: string, other?: string): string {
  return `${formatNumber(count)} ${pluralize(count, one, other)}`
}
