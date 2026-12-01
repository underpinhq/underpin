// Helpers the entries share. Nothing here is exported from the package.

export const DAY_MS: number = 24 * 60 * 60 * 1000

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
