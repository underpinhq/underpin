/** Serialize JSON input with stable object keys and preserve array order and JSON omissions. */
export function stableJson(value: unknown): string {
  const result = JSON.stringify(value, (_, item: unknown) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item
    return Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
  })
  if (result === undefined) throw new TypeError("Expected a JSON value")
  return result
}
