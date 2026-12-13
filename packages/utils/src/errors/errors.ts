/**
 * Uses a nonempty string or a nonempty string `message`, then `fallback`.
 * Without a fallback, errors with empty messages yield their names. Other values are stringified.
 * @example
 * getErrorMessage(new Error("Upload failed")) // "Upload failed"
 * getErrorMessage({ code: 500 }, "Something went wrong") // "Something went wrong"
 */
export function getErrorMessage(error: unknown, fallback?: string): string {
  if (typeof error === "string" && error) return error

  if (typeof error === "object" && error !== null && "message" in error) {
    if (typeof error.message === "string" && error.message) return error.message
  }

  if (fallback !== undefined) return fallback

  // An Error's properties are not enumerable, so JSON would give "{}". Its name is more useful.
  if (error instanceof Error) return String(error)

  try {
    return JSON.stringify(error) ?? String(error)
  } catch {
    // JSON.stringify throws on circular references and BigInt values.
    return String(error)
  }
}

/**
 * Preserves existing errors and their stacks. Wraps other values as the `cause`
 * of a new error with a message from {@link getErrorMessage}.
 */
export function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(getErrorMessage(error), { cause: error })
}
