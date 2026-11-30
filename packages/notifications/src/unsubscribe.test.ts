import { describe, expect, it } from "bun:test"
import { createUnsubscribeToken, getUnsubscribeHeaders, verifyUnsubscribeToken } from "~/index"

const secret = "test-secret-with-at-least-32-characters"

const target = {
  userId: "user_1",
  category: "site-reports",
  channel: "email",
  scope: "site_1",
}

describe("unsubscribe tokens", () => {
  it("verifies a token it signed back to the same target", () => {
    const token = createUnsubscribeToken(secret, target)

    expect(verifyUnsubscribeToken(secret, token)).toEqual(target)
  })

  it("keeps an empty scope", () => {
    const token = createUnsubscribeToken(secret, { ...target, scope: "" })

    expect(verifyUnsubscribeToken(secret, token)?.scope).toBe("")
  })

  it("produces a URL-safe token", () => {
    expect(createUnsubscribeToken(secret, { ...target, userId: "Łukasz?&=/+" })).toMatch(
      /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/,
    )
  })

  it("rejects a token signed with another secret", () => {
    const token = createUnsubscribeToken("another-secret-with-at-least-32-chars", target)

    expect(verifyUnsubscribeToken(secret, token)).toBeUndefined()
  })

  it("rejects a token whose payload was changed", () => {
    const [, signature] = createUnsubscribeToken(secret, target).split(".")
    const forged = Buffer.from(
      JSON.stringify([1, "user_2", "site-reports", "email", "site_1"]),
    ).toString("base64url")

    expect(verifyUnsubscribeToken(secret, `${forged}.${signature}`)).toBeUndefined()
  })

  it("rejects a token whose signature was changed", () => {
    const token = createUnsubscribeToken(secret, target)
    const tampered = `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`

    expect(verifyUnsubscribeToken(secret, tampered)).toBeUndefined()
  })

  it.each(["", "abc", "a.b.c", ".", "not-base64.signature"])("rejects %j", token => {
    expect(verifyUnsubscribeToken(secret, token)).toBeUndefined()
  })

  it("throws for a secret shorter than 32 characters", () => {
    expect(() => createUnsubscribeToken("short", target)).toThrow(
      "The unsubscribe secret must be at least 32 characters long.",
    )
  })
})

describe("getUnsubscribeHeaders", () => {
  it("returns the RFC 8058 one-click headers", () => {
    expect(getUnsubscribeHeaders("https://app.example.com/unsubscribe?token=abc")).toEqual({
      "List-Unsubscribe": "<https://app.example.com/unsubscribe?token=abc>",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    })
  })
})
