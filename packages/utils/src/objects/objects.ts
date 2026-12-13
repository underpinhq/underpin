/**
 * Only plain objects with no own enumerable string keys count as empty.
 * Arrays and class instances return false.
 */
export function isEmptyObject(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false

  const prototype = Object.getPrototypeOf(value)
  return (prototype === Object.prototype || prototype === null) && !Object.keys(value).length
}

/** Narrows `key` to an own property. Inherited keys such as `toString` do not count. */
export function isKeyInObject<T extends object>(key: PropertyKey, target: T): key is keyof T {
  return Object.hasOwn(target, key)
}

/** Copies the selected properties, including inherited ones. Skips missing keys. */
export function pick<T extends object, K extends keyof T>(
  source: T,
  keys: readonly K[],
): Pick<T, K> {
  const result = {} as Pick<T, K>

  for (const key of keys) {
    if (key in source) result[key] = source[key]
  }

  return result
}

/** Returns a shallow copy without the listed keys. */
export function omit<T extends object, K extends keyof T>(
  source: T,
  keys: readonly K[],
): Omit<T, K> {
  const result = { ...source }

  for (const key of keys) {
    delete result[key]
  }

  return result
}
