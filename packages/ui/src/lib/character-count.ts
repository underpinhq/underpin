/** How a character counter reads: within the limit, near it, or past it. */
export type CharacterCountTone = "neutral" | "warning" | "danger"

/** The share of the limit at which a counter turns to the warning tone by default. */
const WARNING_SHARE = 0.9

/** The count at which a counter turns to the warning tone: 90% of the limit, rounded up. */
export function getWarningCount(limit: number) {
  return Math.ceil(limit * WARNING_SHARE)
}

/** The tone of a count against its limit: warning from `warningAt`, danger past the limit. */
export function getCharacterCountTone(
  count: number,
  limit: number,
  warningAt = getWarningCount(limit),
): CharacterCountTone {
  if (count > limit) return "danger"
  if (count >= warningAt) return "warning"
  return "neutral"
}
