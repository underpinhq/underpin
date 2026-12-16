import { expect, test } from "bun:test"
import { createHash, createHmac } from "node:crypto"
import { isReplayed, markReplayed, parseIdempotencyKey, requestFingerprint, retryKey } from "./http"
import { stableJson } from "./index"

test("distinguishes missing keys from malformed and valid keys", () => {
  expect(parseIdempotencyKey(null)).toEqual({ kind: "missing" })
  expect(parseIdempotencyKey(undefined)).toEqual({ kind: "missing" })
  expect(parseIdempotencyKey("")).toEqual({ kind: "invalid" })
  expect(parseIdempotencyKey("a".repeat(256))).toEqual({ kind: "invalid" })
  expect(parseIdempotencyKey("a".repeat(255)).kind).toBe("valid")
  expect(parseIdempotencyKey("abc", 2).kind).toBe("invalid")
  expect(parseIdempotencyKey("abc")).toEqual({ kind: "valid", key: "abc" })
})

test("only marks successful replays when asked", () => {
  const headers = new Headers({ "idempotent-replayed": "false" })
  expect(isReplayed(headers)).toBe(false)
  markReplayed(headers)
  expect(isReplayed(headers)).toBe(true)
  expect(headers.get("idempotent-replayed")).toBe("true")
})

test("preserves nested keys, array order and JSON encoding", () => {
  const body = stableJson({ z: null, a: [{ z: 1, a: 2 }, undefined, 0], other: undefined })
  expect(body).toBe('{"a":[{"a":2,"z":1},null,0],"z":null}')
  expect(stableJson({ a: [{ a: 2, z: 1 }, null, 0], z: null })).toBe(body)
  expect(stableJson([1, 2])).not.toEqual(stableJson([2, 1]))
  expect(stableJson(JSON.parse('{"nested":{"__proto__":1}}'))).toBe('{"nested":{"__proto__":1}}')
  expect(() => stableJson(undefined)).toThrow()
})

test("binds retry keys to the exact method, resolved target, query and body", () => {
  const args = ["POST", "/teams/1?sort=asc", "{}"] as const
  const bytes = "POST /teams/1?sort=asc\n{}"
  const expected = createHash("sha256").update(bytes).digest("hex")
  expect(requestFingerprint(...args)).toBe(expected)
  expect(requestFingerprint(...args, "fixture")).toBe(
    createHmac("sha256", "fixture").update(bytes).digest("hex"),
  )
  const key = retryKey("tool", ...args)
  expect(key).toBe(`tool:${expected}`)
  expect(retryKey("tool", ...args, () => "custom")).toBe("tool:custom")
  for (const [method, target, body] of [
    ["PATCH", args[1], "{}"],
    ["POST", "/teams/2?sort=asc", "{}"],
    ["POST", "/teams/1?sort=desc", "{}"],
    ["POST", args[1], "{ }"],
  ] as const) {
    expect(retryKey("tool", method, target, body)).not.toBe(key)
  }
})
