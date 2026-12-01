import { describe, expect, it } from "bun:test"
import { formatDisplayName } from "~/address"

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
    ["Łukasz", "=?UTF-8?B?xYF1a2Fzeg==?="],
    ["Doe, Jane", '"Doe, Jane"'],
    ['Jane "JD" Doe', '"Jane \\"JD\\" Doe"'],
    ["Back\\slash", '"Back\\\\slash"'],
    ["Jane (Reports)", '"Jane (Reports)"'],
    ["=?UTF-8?B?abc?=", '"=?UTF-8?B?abc?="'],
    ["  Reports  ", "Reports"],
  ])("formats %j as %j", (name, expected) => {
    expect(formatDisplayName(name)).toBe(expected)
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
