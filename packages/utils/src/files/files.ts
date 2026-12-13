import { formatToDecimals } from "../internal/decimals.js"

/**
 * Uses 1,024 bytes per KB. Below 1 KB, the byte count stays unchanged.
 * For larger units, `precision` sets the decimal places and defaults to 0.
 */
export function formatBytes(bytes: number, precision = 0): string {
  const base = 1024
  const units = ["B", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"]
  const largest = units.length - 1

  if (!Number.isFinite(bytes) || Math.abs(bytes) < base) return `${bytes} B`

  let exponent = Math.min(Math.floor(Math.log(Math.abs(bytes)) / Math.log(base)), largest)
  let size = formatToDecimals(bytes / base ** exponent, precision)

  // Rounding 1023.9 KB to whole units should produce 1 MB.
  if (Math.abs(Number(size)) >= base && exponent < largest) {
    exponent++
    size = formatToDecimals(bytes / base ** exponent, precision)
  }

  return `${size} ${units[exponent]}`
}

function parseMimeType(value: string) {
  const [type = "", subtype = ""] = (value.split(";")[0] ?? "").trim().toLowerCase().split("/")
  return type === "*" && !subtype ? { type, subtype: "*" } : { type, subtype }
}

/**
 * Ignores case and parameters. Use `image/*` for any image or `*` (also `*\/*`) for any type.
 * @example
 * isMimeTypeMatch("Text/Plain; charset=utf-8", ["text/plain"]) // true
 */
export function isMimeTypeMatch(mimeType: string, patterns: readonly string[]): boolean {
  const { type, subtype } = parseMimeType(mimeType)
  if (!type || !subtype) return false

  return patterns.some(pattern => {
    const expected = parseMimeType(pattern)

    return (
      (expected.type === "*" || expected.type === type) &&
      (expected.subtype === "*" || expected.subtype === subtype)
    )
  })
}

const CHUNK_BYTES = 0x8000

/**
 * Returns plain Base64 without a data URL prefix in browsers, Node.js and Bun.
 * @example
 * await toBase64(new Blob(["hi"])) // "aGk="
 */
export async function toBase64(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ""

  // Spreading a large file in one call can overflow the stack.
  for (let index = 0; index < bytes.length; index += CHUNK_BYTES) {
    binary += String.fromCharCode(...bytes.subarray(index, index + CHUNK_BYTES))
  }

  return btoa(binary)
}

/**
 * Returns a Base64 data URL using the blob's type or `application/octet-stream`.
 * Works in browsers, Node.js and Bun.
 */
export async function toDataUrl(file: Blob): Promise<string> {
  return `data:${file.type || "application/octet-stream"};base64,${await toBase64(file)}`
}
