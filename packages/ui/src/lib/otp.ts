/** Which characters a one-time code holds: digits from an authenticator or an SMS, or letters and digits for a backup code. */
export type OtpCharacters = "numeric" | "alphanumeric"

const REJECTED: Record<OtpCharacters, RegExp> = {
  numeric: /[^0-9]/g,
  alphanumeric: /[^0-9a-z]/gi,
}

/**
 * Splits a code into the groups its slots are drawn in: an even code of six or more in two
 * halves (`482 913`, `k7m2q 9qdxa`), anything shorter in one run.
 */
export function getOtpGroups(length: number) {
  if (length >= 6 && length % 2 === 0) return [length / 2, length / 2]
  return [length]
}

/**
 * Drops every character a code cannot hold (spaces, dashes, the words around a pasted code),
 * keeps the case as typed, and cuts the result to `length`. `caret`, a position in `text`,
 * comes back as the same position in the result, so an edit in the middle keeps its place.
 */
export function normalizeOtp(
  text: string,
  characters: OtpCharacters,
  length: number,
  caret = text.length,
) {
  const value = text.replace(REJECTED[characters], "").slice(0, length)
  const before = text.slice(0, caret).replace(REJECTED[characters], "").length
  return { value, caret: Math.min(before, value.length) }
}

/**
 * The selection that puts the caret on slot `index`: the character in it, so the next key
 * replaces it, or an empty selection after the last character, where the next key adds one.
 */
export function getOtpSlotRange(index: number, value: string): [number, number] {
  if (index < value.length) return [index, index + 1]
  return [value.length, value.length]
}

/**
 * The code with `separator` between its groups, for a server that checks the code as it was
 * issued: a Better Auth backup code is `aB3xK-9mQ2z`, so the field's `aB3xK9mQ2z` goes back as
 * `formatOtp(code, [5, 5])`.
 */
export function formatOtp(value: string, groups: number[], separator = "-") {
  const parts: string[] = []
  let offset = 0
  for (const count of groups) {
    const part = value.slice(offset, offset + count)
    if (part) parts.push(part)
    offset += count
  }
  return parts.join(separator)
}
