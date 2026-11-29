import { createHmac, timingSafeEqual } from "node:crypto"

// What one unsubscribe token disables: one category on one channel for one user.
export interface UnsubscribeTarget {
  userId: string
  category: string
  channel: string
  // Empty for a preference that covers every scope.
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

// Signs the target with HMAC-SHA256. The token never expires: an unsubscribe link in an old
// email must keep working.
export function createUnsubscribeToken(secret: string, target: UnsubscribeTarget): string {
  assertSecret(secret)

  const { userId, category, channel, scope } = target
  const payload = Buffer.from(
    JSON.stringify([TOKEN_VERSION, userId, category, channel, scope]),
  ).toString("base64url")

  return `${payload}.${sign(secret, payload)}`
}

// Returns the target of a token this secret signed, or `undefined` for any other string.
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

// The RFC 8058 one-click headers. A mail client POSTs `List-Unsubscribe=One-Click` to the URL.
export function getUnsubscribeHeaders(url: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${url}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  }
}

// RFC 8058 requires HTTPS. Plain HTTP stays allowed for a local host, so development works.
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
