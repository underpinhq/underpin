import { isTruthy } from "../helpers/helpers.js"

/** Direct assignment to `__proto__` can change the target's prototype. */
function setOwn<K extends PropertyKey, V>(target: Record<K, V>, key: K, value: V) {
  if (key === "__proto__") {
    Object.defineProperty(target, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    })
  } else {
    target[key] = value
  }
}

/** Counts up by one, including both integer endpoints. Returns `[]` when `end < start`. */
export function range(start: number, end: number): number[] {
  const length = end - start + 1

  return Array.from({ length }, (_, index) => index + start)
}

/** Keeps the first item for each key in input order. */
export function uniqBy<T, K>(items: readonly T[], key: (item: T) => K): T[] {
  const seen = new Set<K>()

  return items.filter(item => {
    const itemKey = key(item)
    if (seen.has(itemKey)) return false
    seen.add(itemKey)
    return true
  })
}

/** Keeps the first occurrence of each value using `Set` equality. */
export function uniq<T>(items: readonly T[]): T[] {
  return [...new Set(items)]
}

/**
 * Rounds `size` down and keeps any remainder in a shorter final chunk.
 * @throws {RangeError} If `size` is below 1 or `NaN`.
 */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunkSize = Math.floor(size)

  if (Number.isNaN(chunkSize) || chunkSize < 1) {
    throw new RangeError(`chunk size must be at least 1, received ${size}`)
  }

  const chunks: T[][] = []

  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize))
  }

  return chunks
}

/** Groups items by key, preserving input order within each group. */
export function groupBy<T, K extends PropertyKey>(
  items: readonly T[],
  key: (item: T) => K,
): Record<K, T[]> {
  const groups = {} as Record<K, T[]>

  for (const item of items) {
    const groupKey = key(item)

    if (Object.hasOwn(groups, groupKey)) {
      groups[groupKey].push(item)
    } else {
      setOwn(groups, groupKey, [item])
    }
  }

  return groups
}

/**
 * Stores the last item for each key. Pass `value` to transform each item before storing it.
 * @example
 * keyBy(users, user => user.id) // { u1: { id: "u1", name: "Ada" } }
 * keyBy(users, user => user.id, user => user.name) // { u1: "Ada" }
 */
export function keyBy<T, K extends PropertyKey>(
  items: readonly T[],
  key: (item: T) => K,
): Record<K, T>
export function keyBy<T, K extends PropertyKey, V>(
  items: readonly T[],
  key: (item: T) => K,
  value: (item: T) => V,
): Record<K, V>
export function keyBy<T, K extends PropertyKey, V>(
  items: readonly T[],
  key: (item: T) => K,
  value?: (item: T) => V,
): Record<K, T | V> {
  const indexed = {} as Record<K, T | V>

  for (const item of items) {
    setOwn(indexed, key(item), value ? value(item) : item)
  }

  return indexed
}

/** Counts occurrences of each key. */
export function countBy<T, K extends PropertyKey>(
  items: readonly T[],
  key: (item: T) => K,
): Record<K, number> {
  const counts = {} as Record<K, number>

  for (const item of items) {
    const itemKey = key(item)
    setOwn(counts, itemKey, (Object.hasOwn(counts, itemKey) ? counts[itemKey] : 0) + 1)
  }

  return counts
}

/** Drops all falsy values, including `0`, `""` and `NaN`. */
export function compact<T>(items: readonly (T | null | undefined | false)[]): T[] {
  return items.filter(isTruthy)
}

export type SortValue = number | string | Date

/** Override the default direction for one {@link sortBy} key. */
export interface SortKey<T> {
  key: (item: T) => SortValue
  /** Defaults to the overall sort order. */
  order?: "asc" | "desc"
}

export interface SortByOptions {
  /** The direction for keys without their own `order`. Defaults to "asc". */
  order?: "asc" | "desc"
  /**
   * Use `"locale"` (default) for display text or `"binary"` for stable keys.
   * Binary comparison uses UTF-16 code units.
   */
  compare?: "locale" | "binary"
}

function compareValues(a: SortValue, b: SortValue, compare: SortByOptions["compare"]) {
  if (compare === "locale" && typeof a === "string" && typeof b === "string") {
    return a.localeCompare(b)
  }

  return a < b ? -1 : a > b ? 1 : 0
}

/**
 * Sorts a copy by each key in turn. Ties preserve input order.
 * Strings use `localeCompare` by default. Numbers and dates sort by value.
 * @example
 * sortBy(posts, post => post.publishedAt, { order: "desc" })
 * sortBy(users, [{ key: user => user.score, order: "desc" }, user => user.name])
 * sortBy(tokens, token => token, { compare: "binary" })
 */
export function sortBy<T>(
  items: readonly T[],
  keys: ((item: T) => SortValue) | SortKey<T> | readonly (((item: T) => SortValue) | SortKey<T>)[],
  { order = "asc", compare = "locale" }: SortByOptions = {},
): T[] {
  const sortKeys = (Array.isArray(keys) ? keys : [keys]).map(sortKey =>
    typeof sortKey === "function"
      ? { key: sortKey, direction: order === "asc" ? 1 : -1 }
      : { key: sortKey.key, direction: (sortKey.order ?? order) === "asc" ? 1 : -1 },
  )

  // Cache keys so each selector runs once per item.
  const entries = items.map(item => ({ item, values: sortKeys.map(({ key }) => key(item)) }))

  entries.sort((a, b) => {
    for (const [index, { direction }] of sortKeys.entries()) {
      const result = compareValues(a.values[index]!, b.values[index]!, compare)
      if (result !== 0) return result * direction
    }

    return 0
  })

  return entries.map(({ item }) => item)
}

/** Returns 0 for an empty array. */
export function sum(items: readonly number[]): number {
  return items.reduce((total, item) => total + item, 0)
}

/** Adds the selected values, starting at 0. */
export function sumBy<T>(items: readonly T[], key: (item: T) => number): number {
  return items.reduce((total, item) => total + key(item), 0)
}
