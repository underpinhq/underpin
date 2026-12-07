import { describe, expect, test } from "bun:test"
import { formatOtp, getOtpGroups, getOtpSlotRange, normalizeOtp } from "./otp"

describe("getOtpGroups", () => {
  test("splits an even code of six or more in half", () => {
    expect(getOtpGroups(6)).toEqual([3, 3])
    expect(getOtpGroups(8)).toEqual([4, 4])
    expect(getOtpGroups(10)).toEqual([5, 5])
  })

  test("keeps a short or odd code in one run", () => {
    expect(getOtpGroups(4)).toEqual([4])
    expect(getOtpGroups(7)).toEqual([7])
  })
})

describe("normalizeOtp", () => {
  test("drops the spaces and dashes of a pasted code", () => {
    expect(normalizeOtp("482 913", "numeric", 6).value).toBe("482913")
    expect(normalizeOtp("482-913", "numeric", 6).value).toBe("482913")
  })

  test("keeps a backup code's case and drops its dash", () => {
    expect(normalizeOtp("aB3xK-9mQ2z", "alphanumeric", 10).value).toBe("aB3xK9mQ2z")
  })

  test("drops letters from a numeric code and cuts it to length", () => {
    expect(normalizeOtp("Your code: 4829137", "numeric", 6).value).toBe("482913")
  })

  test("maps the caret past the characters it dropped", () => {
    expect(normalizeOtp("48 2", "numeric", 6, 3)).toEqual({ value: "482", caret: 2 })
    expect(normalizeOtp("12x3", "numeric", 6, 3)).toEqual({ value: "123", caret: 2 })
  })

  test("keeps the caret inside a cut value", () => {
    expect(normalizeOtp("1234567", "numeric", 6, 7)).toEqual({ value: "123456", caret: 6 })
  })
})

describe("getOtpSlotRange", () => {
  test("selects a filled slot's character", () => {
    expect(getOtpSlotRange(1, "482")).toEqual([1, 2])
  })

  test("puts the caret after the last character for an empty slot", () => {
    expect(getOtpSlotRange(5, "482")).toEqual([3, 3])
  })
})

describe("formatOtp", () => {
  test("joins the groups with a dash", () => {
    expect(formatOtp("aB3xK9mQ2z", [5, 5])).toBe("aB3xK-9mQ2z")
    expect(formatOtp("482913", [3, 3], " ")).toBe("482 913")
  })

  test("adds no trailing separator to a partial code", () => {
    expect(formatOtp("aB3", [5, 5])).toBe("aB3")
  })
})
