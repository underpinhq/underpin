/**
 * Evicts the oldest entry at `limit` (default 100) so request-supplied locales
 * and time zones cannot grow the cache indefinitely.
 */
export function createBoundedCache<Value>(
  limit = 100,
): (key: string, create: () => Value) => Value {
  const cache = new Map<string, Value>()

  return function getOrCreate(key: string, create: () => Value) {
    const cached = cache.get(key)
    if (cached !== undefined) return cached

    const value = create()

    // Maps keep insertion order, so the first key is the oldest entry.
    if (cache.size >= limit) {
      cache.delete(cache.keys().next().value!)
    }

    cache.set(key, value)
    return value
  }
}

/** Builds a stable key for flat options regardless of property order. */
export function serializeOptions(options: object): string {
  return JSON.stringify(options, Object.keys(options).sort())
}
