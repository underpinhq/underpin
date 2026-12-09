import { describe, expect, test } from "bun:test"
import { getCharacterCountTone, getWarningCount } from "./character-count"

describe("getWarningCount", () => {
  test("is 90% of the limit, rounded up", () => {
    expect(getWarningCount(60)).toBe(54)
    expect(getWarningCount(160)).toBe(144)
    expect(getWarningCount(5)).toBe(5)
  })
})

describe("getCharacterCountTone", () => {
  test("is neutral under the warning count", () => {
    expect(getCharacterCountTone(0, 60)).toBe("neutral")
    expect(getCharacterCountTone(53, 60)).toBe("neutral")
  })

  test("warns from the warning count up to the limit", () => {
    expect(getCharacterCountTone(54, 60)).toBe("warning")
    expect(getCharacterCountTone(60, 60)).toBe("warning")
  })

  test("is danger past the limit", () => {
    expect(getCharacterCountTone(61, 60)).toBe("danger")
  })

  test("takes the caller's warning count", () => {
    expect(getCharacterCountTone(40, 60, 40)).toBe("warning")
    expect(getCharacterCountTone(39, 60, 40)).toBe("neutral")
  })
})
