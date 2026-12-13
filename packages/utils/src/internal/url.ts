export const HTTP_PROTOCOL: RegExp = /^https?:\/\//i

/** Keeps a lone root slash. The loop avoids quadratic backtracking on long runs of slashes. */
export function removeTrailingSlash(value: string): string {
  let end = value.length
  while (end > 1 && value[end - 1] === "/") end--
  return value.slice(0, end)
}

export function trimSlashes(value: string): string {
  let start = 0
  let end = value.length
  while (start < end && value[start] === "/") start++
  while (end > start && value[end - 1] === "/") end--
  return value.slice(start, end)
}

export function normalizeUrl(url?: string): string {
  if (!url) return ""

  const normalized = url.trim()

  // With a query or hash, the trailing slash sits before it, so only the path is trimmed.
  if (normalized.includes("?") || normalized.includes("#")) {
    try {
      const parsedUrl = new URL(normalized)
      parsedUrl.pathname = removeTrailingSlash(parsedUrl.pathname)
      return parsedUrl.toString()
    } catch {}
  }

  return removeTrailingSlash(normalized)
}

export function isLocalhostUrl(url?: string): boolean {
  if (!url) return false

  try {
    const absolute = HTTP_PROTOCOL.test(url) ? url : `http://${url.replace(/^\/\//, "")}`
    const { hostname } = new URL(absolute)

    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "[::1]" ||
      hostname.endsWith(".localhost")
    )
  } catch {
    return url.includes("localhost") || url.includes("127.0.0.1")
  }
}
