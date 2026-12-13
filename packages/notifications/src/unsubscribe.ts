import { createHmac, timingSafeEqual } from "node:crypto"

export interface UnsubscribeTarget {
  userId: string
  category: string
  channel: string
  // An empty string targets the global preference.
  scope: string
}

const TOKEN_VERSION = 1

const MIN_SECRET_LENGTH = 32

function sign(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url")
}

function isTokenPayload(value: unknown): value is [number, string, string, string, string] {
  return (
    Array.isArray(value) &&
    value.length === 5 &&
    value[0] === TOKEN_VERSION &&
    value.slice(1).every(part => typeof part === "string")
  )
}

export function assertSecret(secret: string): void {
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`The unsubscribe secret must be at least ${MIN_SECRET_LENGTH} characters long.`)
  }
}

// HMAC-SHA256 tokens never expire so links in old emails keep working.
export function createUnsubscribeToken(secret: string, target: UnsubscribeTarget): string {
  assertSecret(secret)

  const { userId, category, channel, scope } = target
  const payload = Buffer.from(
    JSON.stringify([TOKEN_VERSION, userId, category, channel, scope]),
  ).toString("base64url")

  return `${payload}.${sign(secret, payload)}`
}

// Use `notifications.verifyToken` to also check the channel and category.
export function verifyUnsubscribeToken(
  secret: string,
  token: string,
): UnsubscribeTarget | undefined {
  assertSecret(secret)

  const [payload, signature, ...rest] = token.split(".")

  if (!payload || !signature || rest.length > 0) {
    return
  }

  const expected = Buffer.from(sign(secret, payload))
  const actual = Buffer.from(signature)

  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return
  }

  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))

    if (!isTokenPayload(parsed)) {
      return
    }

    const [, userId, category, channel, scope] = parsed

    return { userId, category, channel, scope }
  } catch {}
}

// Mail clients POST `List-Unsubscribe=One-Click` to this URL (RFC 8058).
export function getUnsubscribeHeaders(url: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${url}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  }
}

// Allow HTTP on loopback for local testing of the HTTPS endpoint (RFC 8058).
export function assertUnsubscribeUrl(url: string): void {
  const { protocol, hostname } = new URL(url)
  const isLocal = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]"

  if (protocol !== "https:" && !(protocol === "http:" && isLocal)) {
    throw new Error("The unsubscribe URL must use HTTPS.")
  }
}

export function withToken(url: string, token: string): string {
  const withParam = new URL(url)
  withParam.searchParams.set("token", token)

  return withParam.toString()
}
