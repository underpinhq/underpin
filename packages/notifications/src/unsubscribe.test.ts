import { describe, expect, it } from "bun:test"
import { createUnsubscribeToken, verifyUnsubscribeToken } from "~/index"

const secret = "test-secret-with-at-least-32-characters"

const target = {
  userId: "user_1",
  category: "site-reports",
  channel: "email",
  scope: "site_1",
}

describe("unsubscribe tokens", () => {
  it("verifies a token it signed back to the same target, with an empty scope too", () => {
    const token = createUnsubscribeToken(secret, target)
    const unscoped = createUnsubscribeToken(secret, { ...target, scope: "" })

    expect(verifyUnsubscribeToken(secret, token)).toEqual(target)
    expect(verifyUnsubscribeToken(secret, unscoped)?.scope).toBe("")
  })

  it("produces a URL-safe token", () => {
    expect(createUnsubscribeToken(secret, { ...target, userId: "Łukasz?&=/+" })).toMatch(
      /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/,
    )
  })

  it("rejects a token signed with another secret, or with a changed payload or signature", () => {
    const token = createUnsubscribeToken(secret, target)
    const [, signature] = token.split(".")
    const payload = Buffer.from(
      JSON.stringify([1, "user_2", "site-reports", "email", "site_1"]),
    ).toString("base64url")

    expect(
      verifyUnsubscribeToken(secret, createUnsubscribeToken(`${secret}-rotated`, target)),
    ).toBeUndefined()
    expect(verifyUnsubscribeToken(secret, `${payload}.${signature}`)).toBeUndefined()
    expect(
      verifyUnsubscribeToken(secret, `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`),
    ).toBeUndefined()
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
