import type { ReactNode } from "react"

export interface CommandMenuOption {
  /** Unique across the whole menu. */
  id: string
  label: string
  /** Additional search terms, such as “settings” for “Preferences”. */
  keywords?: readonly string[]
  /** Use a 16px icon or a 20px avatar or favicon. */
  icon?: ReactNode
  /** Searchable text after the label. */
  detail?: string
  hint?: ReactNode
  /** Displays the shortcut only. Register it separately with `useShortcut`. */
  shortcut?: string
  /** Renders the row as a link through `renderLink`. */
  href?: string
  /** Runs an action for a row without `href`, then closes the menu. */
  onSelect?: () => void
  /** Keyboard navigation can still highlight disabled rows. Enter has no effect. */
  disabled?: boolean
}

export interface CommandMenuOptionGroup {
  /** Unique across the menu. */
  id: string
  label?: string
  items: readonly CommandMenuOption[]
}

function foldText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
}

/** Matches all query words across the label, detail and keywords, ignoring case and accents. */
export function isCommandMatch(item: CommandMenuOption, query: string) {
  const words = foldText(query).split(/\s+/).filter(Boolean)
  const haystack = foldText([item.label, item.detail ?? "", ...(item.keywords ?? [])].join(" "))
  return words.every(word => haystack.includes(word))
}

/** Keeps matching rows in order and removes empty groups. */
export function filterCommandGroups(groups: readonly CommandMenuOptionGroup[], query: string) {
  if (!query.trim()) return groups.filter(group => group.items.length > 0)

  return groups.flatMap(group => {
    const items = group.items.filter(item => isCommandMatch(item, query))
    return items.length ? [{ ...group, items }] : []
  })
}
