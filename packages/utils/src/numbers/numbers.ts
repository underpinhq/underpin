/** Omit either bound to clamp in one direction only. */
export function clamp(value: number, min?: number, max?: number): number {
  if (min !== undefined && max !== undefined) {
    return Math.min(Math.max(value, min), max)
  }
  if (min !== undefined) {
    return Math.max(value, min)
  }
  if (max !== undefined) {
    return Math.min(value, max)
  }

  return value
}

/** Defaults to two decimal places. Halves round away from zero, so `-2.345` becomes `-2.35`. */
export function preciseRound(value: number, decimals = 2): number {
  const factor = 10 ** decimals

  // Math.round alone rounds negative ties toward zero.
  const rounded =
    (Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * factor)) / factor

  // Avoid returning -0 for small negative values.
  return rounded === 0 ? 0 : rounded
}
