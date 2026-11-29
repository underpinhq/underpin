import { describe, expect, it } from "bun:test"
import { formatAddress, formatDisplayName, toAddressList } from "~/address"

function decodeEncodedWords(value: string): string {
  return value
    .split(" ")
    .map(word => {
      const match = /^=\?UTF-8\?B\?(.*)\?=$/.exec(word)
      return Buffer.from(match?.[1] ?? "", "base64").toString("utf8")
    })
    .join("")
}

describe("formatDisplayName", () => {
  it.each([
    ["Reports", "Reports"],
    ["Jane O'Neil", "Jane O'Neil"],
    ["Doe, Jane", '"Doe, Jane"'],
    ['Jane "JD" Doe', '"Jane \\"JD\\" Doe"'],
    ["Back\\slash", '"Back\\\\slash"'],
    ["Jane (Reports)", '"Jane (Reports)"'],
    ["=?UTF-8?B?abc?=", '"=?UTF-8?B?abc?="'],
    ["  Reports  ", "Reports"],
  ])("formats %j as %j", (name, expected) => {
    expect(formatDisplayName(name)).toBe(expected)
  })

  it("encodes a non-ASCII name as a UTF-8 encoded word", () => {
    expect(formatDisplayName("Łukasz")).toBe("=?UTF-8?B?xYF1a2Fzeg==?=")
  })

  it("replaces line breaks so a name cannot add a header", () => {
    expect(formatDisplayName("Jane\r\nBcc: attacker@example.com")).toBe(
      '"Jane Bcc: attacker@example.com"',
    )
  })

  it("splits a long name into encoded words of at most 75 characters", () => {
    const name = "Żółć ".repeat(20).trim()
    const encoded = formatDisplayName(name)
    const words = encoded.split(" ")

    expect(words.length).toBeGreaterThan(1)
    for (const word of words) {
      expect(word.length).toBeLessThanOrEqual(75)
    }
    expect(decodeEncodedWords(encoded)).toBe(name)
  })

  it("never splits a multibyte character across encoded words", () => {
    const name = "😀".repeat(30)

    expect(decodeEncodedWords(formatDisplayName(name))).toBe(name)
  })
})

describe("formatAddress", () => {
  it("throws a TypeError for an address object without an email", () => {
    expect(() => formatAddress({ email: undefined as unknown as string })).toThrow(TypeError)
  })

  it.each([
    ["reader@example.net", "reader@example.net"],
    ["Reader <reader@example.net>", "Reader <reader@example.net>"],
    [{ email: "reader@example.net" }, "reader@example.net"],
    [{ email: "reader@example.net", name: "" }, "reader@example.net"],
    [{ email: "reader@example.net", name: "Reader" }, "Reader <reader@example.net>"],
  ] as const)("formats %j as %j", (address, expected) => {
    expect(formatAddress(address)).toBe(expected)
  })
})

describe("toAddressList", () => {
  it("returns undefined for a missing field", () => {
    expect(toAddressList(undefined)).toBeUndefined()
  })

  it("wraps a single address and maps an array", () => {
    expect(toAddressList({ email: "a@example.net", name: "A" })).toEqual(["A <a@example.net>"])
    expect(toAddressList(["a@example.net", { email: "b@example.net" }])).toEqual([
      "a@example.net",
      "b@example.net",
    ])
  })
})
