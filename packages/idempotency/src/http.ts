import { createHash, createHmac } from "node:crypto"

export const IDEMPOTENCY_KEY = "Idempotency-Key"
export const IDEMPOTENT_REPLAYED = "Idempotent-Replayed"

export type ParsedKey = { kind: "missing" } | { kind: "invalid" } | { kind: "valid"; key: string }

/** Pass the header as received. An empty value is different from an absent header. */
export function parseIdempotencyKey(value: string | null | undefined, maxLength = 255): ParsedKey {
  if (value == null) return { kind: "missing" }
  if (!value || value.length > maxLength) return { kind: "invalid" }
  return { kind: "valid", key: value }
}

export function isReplayed(headers: Pick<Headers, "get">): boolean {
  return headers.get(IDEMPOTENT_REPLAYED) === "true"
}

export function markReplayed(headers: Pick<Headers, "set">): void {
  headers.set(IDEMPOTENT_REPLAYED, "true")
}

export type RequestHash = (method: string, target: string, body: string) => string

/** Include the query string in the target. Supply a dedicated HMAC key for sensitive bodies. */
export function requestFingerprint(
  method: string,
  target: string,
  body: string,
  secret?: string,
): string {
  const hash = secret === undefined ? createHash("sha256") : createHmac("sha256", secret)
  return hash.update(`${method} ${target}\n${body}`).digest("hex")
}

/** Keep the prefix and hash function stable for the lifetime of a saved response. */
export function retryKey(
  prefix: string,
  method: string,
  target: string,
  body: string,
  hash: RequestHash = requestFingerprint,
): string {
  return `${prefix}:${hash(method, target, body)}`
}
