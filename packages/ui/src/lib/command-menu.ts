import type { ReactNode } from "react"

/** One row of a command menu: a place to go or an action to run. */
export interface CommandMenuItem {
  /** Unique across the whole menu. */
  id: string
  /** What the row says, and what a query matches. */
  label: string
  /** Words a query also matches that the label leaves out: "settings" for "Preferences". */
  keywords?: readonly string[]
  /** A 16px glyph before the label. */
  icon?: ReactNode
  /** Muted text at the row's end, such as a domain or a type. */
  hint?: ReactNode
  /**
   * A shortcut shown at the row's end, such as `"mod+1"`. It is a label only: register the key
   * itself with `useShortcut`, so it works with the menu closed.
   */
  shortcut?: string
  /** Where the row goes. Rendered as a link, through the menu's `renderLink`. */
  href?: string
  /** What the row does, for a row with no `href`. The menu closes after it. */
  onSelect?: () => void
}

/** A run of rows under one heading: "Navigate", "Actions", "Tools". */
export interface CommandMenuGroup {
  /** Unique across the menu. */
  id: string
  /** The heading above the rows. Left out, the group has none. */
  label?: string
  items: readonly CommandMenuItem[]
}

/** Text folded for matching: lower case, with accents dropped, so "cafe" finds "Café". */
function foldText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
}

/** Whether every word of the query appears in the item's label or its keywords. */
export function isCommandMatch(item: CommandMenuItem, query: string) {
  const words = foldText(query).split(/\s+/).filter(Boolean)
  const haystack = foldText([item.label, ...(item.keywords ?? [])].join(" "))
  return words.every(word => haystack.includes(word))
}

/**
 * The groups with only the rows a query matches, in their own order, dropping a group left
 * empty. A blank query keeps every row.
 */
export function filterCommandGroups(groups: readonly CommandMenuGroup[], query: string) {
  if (!query.trim()) return groups.filter(group => group.items.length > 0)

  return groups.flatMap(group => {
    const items = group.items.filter(item => isCommandMatch(item, query))
    return items.length ? [{ ...group, items }] : []
  })
}
