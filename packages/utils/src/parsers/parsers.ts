/**
 * Clones through JSON. Despite the return type `T`, dates become ISO strings
 * and object properties with functions, symbols or `undefined` disappear.
 * Returns `undefined` when `JSON.stringify` does, and propagates its errors.
 */
export function serialize<T>(data: T): T {
  const json = JSON.stringify(data)
  return json === undefined ? (undefined as T) : JSON.parse(json)
}
