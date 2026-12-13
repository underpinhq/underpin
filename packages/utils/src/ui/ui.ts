/**
 * Minimizes empty slots in the last row, preferring more columns on ties.
 * Rounds bounds down, with a minimum of 1 and a maximum of at least `min`.
 */
export function getBalancedColumns(count: number, min: number, max: number): number {
  const lowest = Math.max(Math.floor(min), 1)
  const highest = Math.max(Math.floor(max), lowest)
  let best = lowest

  for (let columns = lowest; columns <= highest; columns++) {
    const emptySlots = (columns - (count % columns)) % columns
    const bestEmptySlots = (best - (count % best)) % best

    if (emptySlots <= bestEmptySlots) best = columns
  }

  return best
}

/**
 * Use to choose light or dark text. Accepts 3, 4, 6 or 8 hex digits with or without
 * `#`. Ignores alpha and treats invalid RGB digits as dark.
 */
export function isLightColor(color: string): boolean {
  const digits = color.trim().replace(/^#/, "")

  // Short codes repeat each digit: "#fa0" is "#ffaa00".
  const hex =
    digits.length === 3 || digits.length === 4
      ? Array.from(digits.slice(0, 3), digit => `${digit}${digit}`).join("")
      : digits.slice(0, 6)

  if (!/^[0-9a-f]{6}$/i.test(hex)) return false

  const red = Number.parseInt(hex.slice(0, 2), 16)
  const green = Number.parseInt(hex.slice(2, 4), 16)
  const blue = Number.parseInt(hex.slice(4, 6), 16)

  // Perceived brightness, weighted by how sensitive the eye is to each channel (ITU-R BT.601).
  const brightness = red * 0.299 + green * 0.587 + blue * 0.114

  return brightness > 186
}

/** Defaults to page 1 for missing, invalid or nonpositive input. */
export function getCurrentPage(page?: string | null): number {
  if (!page || Number.isNaN(Number(page))) return 1

  // Strings such as "  " or ".5" pass the check above but parse to NaN.
  return Math.max(Number.parseInt(page, 10) || 1, 1)
}

/**
 * Returns Prisma's `skip` and `take` for a 1-based page. Rounds pages down to a minimum of 1.
 * @example
 * getPagination({ page: 3, perPage: 20 }) // { skip: 40, take: 20 }
 */
export function getPagination({ page, perPage }: { page: number; perPage: number }): {
  skip: number
  take: number
} {
  return { skip: (Math.max(Math.floor(page), 1) - 1) * perPage, take: perPage }
}

/** Empty listings have 0 pages. Values of `perPage` below 1 count as 1. */
export function getPageCount(total: number, perPage: number): number {
  return Math.ceil(Math.max(total, 0) / Math.max(perPage, 1))
}

/**
 * Page 1 always exists so an empty listing can show its empty state.
 * @example
 * isPageOutOfRange(4, 3) // true
 * isPageOutOfRange(1, 0) // false
 */
export function isPageOutOfRange(page: number, pageCount: number): boolean {
  return page > 1 && page > pageCount
}

/** Copies the search parameters and omits `page` on the first page. */
export function getPageLink(searchParams: URLSearchParams, pathname: string, page: number): string {
  const params = new URLSearchParams(searchParams)

  if (page > 1) {
    params.set("page", page.toString())
  } else {
    params.delete("page")
  }

  const query = params.toString()
  return query ? `${pathname}?${query}` : pathname
}
