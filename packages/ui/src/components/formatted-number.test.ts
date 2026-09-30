import { describe, expect, test } from "bun:test"
import { FormattedNumber } from "./formatted-number"

// Memoised, so the function it wraps is what renders the text.
const render = FormattedNumber.type

describe("FormattedNumber", () => {
  test("formats with locale, format, prefix and suffix", () => {
    expect(render({ value: 1234 })).toBe("1,234")
    expect(render({ value: 0.87, format: { style: "percent" } })).toBe("87%")
    expect(render({ value: 38, suffix: "s" })).toBe("38s")
    expect(render({ value: 5, prefix: "~" })).toBe("~5")
  })

  test("reuses one formatter per format object", () => {
    const compact = { notation: "compact" } as const
    expect(render({ value: 1234, format: compact })).toBe("1.2K")
    expect(render({ value: 5678, format: compact })).toBe("5.7K")
  })

  test("an explicit locale formats in that locale", () => {
    expect(render({ value: 1234.5, format: { maximumFractionDigits: 1 }, locales: "de-DE" })).toBe(
      "1.234,5",
    )
  })

  test("passes strings through", () => {
    expect(render({ value: "—" })).toBe("—")
  })
})
