import slugifyString from "@sindresorhus/slugify"
import { compact } from "../array/array.js"
import { createBoundedCache } from "../internal/cache.js"

/** Uppercases the first character and leaves the rest unchanged. */
export function ucFirst(string: string): string {
  if (typeof string !== "string") return ""

  return `${string.charAt(0).toUpperCase()}${string.slice(1)}`
}

/** Lowercases the first character and leaves the rest unchanged. */
export function lcFirst(string: string): string {
  if (typeof string !== "string") return ""

  return `${string.charAt(0).toLowerCase()}${string.slice(1)}`
}

export interface TruncateOptions {
  /** The text that marks the cut. It counts toward the length. Defaults to "…". */
  ellipsis?: string
  /** Cut after the last whole word that fits (default), or exactly at the length. */
  wordBoundary?: boolean
}

// Created on first use, so importing the module has no side effects.
let segmenter: Intl.Segmenter | undefined

function toGraphemes(text: string) {
  segmenter ??= new Intl.Segmenter()
  return Array.from(segmenter.segment(text), ({ segment }) => segment)
}

/**
 * Collapses whitespace and treats nullish input as empty. The length includes
 * the ellipsis and counts whole characters, so an emoji stays intact.
 * @example
 * truncate("The quick brown fox jumps", 15) // "The quick…"
 * truncate("The quick brown fox jumps", 15, { wordBoundary: false }) // "The quick brow…"
 */
export function truncate(
  text: string | null | undefined,
  length: number,
  { ellipsis = "…", wordBoundary = true }: TruncateOptions = {},
): string {
  const plain = (text ?? "").replace(/\s+/g, " ").trim()
  const characters = toGraphemes(plain)

  if (characters.length <= length) return plain

  const marker = toGraphemes(ellipsis)
  if (length <= marker.length) return marker.slice(0, Math.max(length, 0)).join("")

  const room = length - marker.length
  let cut = characters.slice(0, room).join("")

  if (wordBoundary && characters[room] !== " ") {
    const lastSpace = cut.lastIndexOf(" ")
    if (lastSpace > 0) cut = cut.slice(0, lastSpace)
  }

  // A trailing punctuation regex can backtrack quadratically on long runs.
  let end = cut.length
  while (end > 0 && " ,;:".includes(cut[end - 1]!)) end--

  return `${cut.slice(0, end)}${ellipsis}`
}

export interface SlugifyOptions {
  /** Split camelCase words, so "HelloWorld" becomes "hello-world". Defaults to false. */
  decamelize?: boolean
}

/**
 * Replaces `#` with `sharp` and `+` with `plus`. Keeps camelCase words together by default.
 * @example
 * slugify("HelloWorld", { decamelize: true }) // "hello-world"
 */
export function slugify(input: string, { decamelize = false }: SlugifyOptions = {}): string {
  return slugifyString(input, {
    decamelize,
    customReplacements: [
      ["#", "sharp"],
      ["+", "plus"],
    ],
  })
}

/**
 * Takes the first Unicode code point of each word and uppercases it, skipping leading punctuation,
 * math symbols and combining marks. A longer value with nothing else returns `""`.
 * Treats one or two code points as initials already. A limit of 0 keeps them all.
 */
export function getInitials(value?: string | null, limit = 0): string {
  const trimmed = (value ?? "").trim()
  const characters = Array.from(trimmed)

  const initials =
    characters.length <= 2
      ? characters.map(character => character.toUpperCase())
      : compact(trimmed.split(/(?:^|\s)[\s\p{P}\p{Sm}\p{M}]*/u)).map(
          word => Array.from(word)[0]?.toUpperCase() ?? "",
        )

  return (limit > 0 ? initials.slice(0, limit) : initials).join("")
}

export interface JoinAsSentenceOptions {
  /** "and" lists (default) or "or" lists. */
  type?: "conjunction" | "disjunction"
  /** BCP 47 locale for words and punctuation. Defaults to `en-US`. */
  locale?: string
  /** Collapse extra items only when at least two would be hidden. No limit by default. */
  limit?: number
  /** Labels the hidden items. Defaults to `${count} more`. */
  formatRest?: (count: number) => string
}

const getCachedListFormat = /* @__PURE__ */ createBoundedCache<Intl.ListFormat>()

/**
 * Uses `Intl.ListFormat` to keep items containing commas intact. An empty list returns `""`.
 * @example
 * joinAsSentence(["a", "b", "c"]) // "a, b, and c"
 * joinAsSentence(["a", "b", "c"], { locale: "en-GB" }) // "a, b and c"
 * joinAsSentence(["a", "b"], { type: "disjunction" }) // "a or b"
 * joinAsSentence(["a", "b", "c", "d"], { limit: 2 }) // "a, b, and 2 more"
 */
export function joinAsSentence(
  items: readonly string[],
  {
    type = "conjunction",
    locale = "en-US",
    limit = Number.POSITIVE_INFINITY,
    formatRest = count => `${count} more`,
  }: JoinAsSentenceOptions = {},
): string {
  const formatter = getCachedListFormat(
    `${locale}:${type}`,
    () => new Intl.ListFormat(locale, { type, style: "long" }),
  )

  const shown = Math.max(0, limit)
  const hidden = items.length - shown

  if (hidden < 2) return formatter.format(items)

  return formatter.format([...items.slice(0, shown), formatRest(hidden)])
}

const xmlEntities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
}

/**
 * Escapes `&`, `<`, `>` and both quotes for XML or HTML text and quoted attributes.
 * @example
 * escapeXml("https://example.com/?a=1&b=2") // "https://example.com/?a=1&amp;b=2"
 */
export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, character => xmlEntities[character] ?? character)
}
