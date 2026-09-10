import { describe, expect, test } from "bun:test"
import { FormattedNumber } from "../src/components/formatted-number"

describe("FormattedNumber", () => {
  test("formats with locale, format, prefix and suffix", () => {
    expect(FormattedNumber({ value: 1234 })).toBe("1,234")
    expect(FormattedNumber({ value: 0.87, format: { style: "percent" } })).toBe("87%")
    expect(FormattedNumber({ value: 38, suffix: "s" })).toBe("38s")
    expect(FormattedNumber({ value: 5, prefix: "~" })).toBe("~5")
  })

  test("passes strings through", () => {
    expect(FormattedNumber({ value: "—" })).toBe("—")
  })
})
