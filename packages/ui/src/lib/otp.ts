export type OtpCharacters = "numeric" | "alphanumeric"

const REJECTED: Record<OtpCharacters, RegExp> = {
  numeric: /[^0-9]/g,
  alphanumeric: /[^0-9a-z]/gi,
}

/** Splits even lengths of six or more into two equal groups. Other lengths use one group. */
export function getOtpGroups(length: number) {
  if (length >= 6 && length % 2 === 0) return [length / 2, length / 2]
  return [length]
}

/** Filters and truncates the code while preserving letter case and adjusting the caret position. */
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

/** Selects the character to replace, or places the caret at the end for new input. */
export function getOtpSlotRange(index: number, value: string): [number, number] {
  if (index < value.length) return [index, index + 1]
  return [value.length, value.length]
}

/** Restores separators for codes that require them, such as `formatOtp(code, [5, 5])`. */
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
