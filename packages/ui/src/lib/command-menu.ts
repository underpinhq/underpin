import type { ReactNode } from "react"

/** One row of a command menu: a place to go or an action to run. */
export interface CommandMenuOption {
  /** Unique across the whole menu. */
  id: string
  /** What the row says, and what a query matches. */
  label: string
  /** Words a query also matches that the label leaves out: "settings" for "Preferences". */
  keywords?: readonly string[]
  /**
   * A 16px glyph before the label. A 20px avatar or favicon also fits: it overhangs the glyph
   * column by 2px on each side, so the labels still line up.
   */
  icon?: ReactNode
  /**
   * Quieter text right after the label, such as a site's domain or a workspace's plan. A query
   * matches it too.
   */
  detail?: string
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
  /**
   * Shown faded, for a row the reader cannot open right now, such as an action their role
   * lacks. The highlight can still reach it, as the listbox pattern allows, and Enter does nothing.
   */
  disabled?: boolean
}

/** A run of rows under one heading: "Navigate", "Actions", "Tools". */
export interface CommandMenuOptionGroup {
  /** Unique across the menu. */
  id: string
  /** The heading above the rows. Left out, the group has none. */
  label?: string
  items: readonly CommandMenuOption[]
}

/** Text folded for matching: lower case, with accents dropped, so "cafe" finds "Café". */
function foldText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
}

/** Whether every word of the query appears in the item's label, detail or keywords. */
export function isCommandMatch(item: CommandMenuOption, query: string) {
  const words = foldText(query).split(/\s+/).filter(Boolean)
  const haystack = foldText([item.label, item.detail ?? "", ...(item.keywords ?? [])].join(" "))
  return words.every(word => haystack.includes(word))
}

/**
 * The groups with only the rows a query matches, in their own order, dropping a group left
 * empty. A blank query keeps every row.
 */
export function filterCommandGroups(groups: readonly CommandMenuOptionGroup[], query: string) {
  if (!query.trim()) return groups.filter(group => group.items.length > 0)

  return groups.flatMap(group => {
    const items = group.items.filter(item => isCommandMatch(item, query))
    return items.length ? [{ ...group, items }] : []
  })
}
