"use client"

import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cloneElement, type ComponentProps, type ReactElement, useState } from "react"
import { popupEmptyClasses, popupGroupLabelClasses, popupItemClasses } from "../lib/classes"
import {
  type CommandMenuGroup,
  type CommandMenuItem,
  filterCommandGroups,
} from "../lib/command-menu"
import { CancelIcon, LoadingIcon, SearchIcon } from "../lib/icons"
import { useShortcut } from "../lib/shortcuts"
import { cn } from "../lib/variants"
import { ComboboxFooter, ComboboxKeyHint } from "./combobox"
import { Dialog, DialogContent } from "./dialog"
import { Kbd } from "./kbd"
import { ShortcutKeys } from "./shortcut-keys"

/** The menu's words, each a prop so a product can translate them. */
export interface CommandMenuLabels {
  /** The dialog's accessible name and the search line's placeholder. */
  title: string
  /** The search line's own name, read when it takes focus. */
  search: string
  /** Shown while nothing matches the query. */
  empty: string
  /** Shown while `loading` and nothing has arrived yet. */
  loading: string
  close: string
  /** The footer's hints. */
  navigate: string
  open: string
  /** The section the opening shortcut is listed under in the shortcuts dialog. */
  shortcutGroup: string
}

export interface CommandMenuProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The rows the menu holds, filtered by the query as the reader types: navigation, actions. */
  groups: readonly CommandMenuGroup[]
  /**
   * Rows found for the query elsewhere, such as a server search, shown after the matches as
   * given. Filter them yourself from `query`.
   */
  results?: readonly CommandMenuGroup[]
  /** The query, for a menu that loads `results` from it. Left out, the menu keeps its own. */
  query?: string
  onQueryChange?: (query: string) => void
  /** While `results` load: a spinner leads the search line, and an empty list says so. */
  loading?: boolean
  /**
   * The key that opens the menu from anywhere on the page, `mod+k` by default. Pass the same
   * key to `RailSearch`'s `keys`, or `false` for a page that opens the menu some other way.
   */
  shortcut?: string | false
  /**
   * The link a row with an `href` renders, such as a router's (`<RouterRowLink />` from
   * `@underpin/ui/router`); it receives the `href`. Defaults to a plain `<a>`.
   */
  renderLink?: ReactElement<ComponentProps<"a">>
  /** The menu's words, English by default. */
  labels?: Partial<CommandMenuLabels>
}

interface CommandMenuRowProps {
  item: CommandMenuItem
  renderLink?: ReactElement<ComponentProps<"a">>
  onDone: () => void
}

const COMMAND_MENU_LABELS: CommandMenuLabels = {
  title: "Search or jump to…",
  search: "Search",
  empty: "No results found.",
  loading: "Searching…",
  close: "Close",
  navigate: "Navigate",
  open: "Open",
  shortcutGroup: "General",
}

/** Modifiers that make a key a chord, which typing in a field never produces by accident. */
const CHORD_MODIFIERS = ["mod", "ctrl", "alt", "meta"]

/** Whether a key string holds a modifier, so it may fire while the reader types in a field. */
function isChord(keys: string) {
  return keys
    .toLowerCase()
    .split("+")
    .some(part => CHORD_MODIFIERS.includes(part.trim()))
}

function CommandMenuRow({ item, renderLink, onDone }: CommandMenuRowProps) {
  const link =
    item.href === undefined
      ? undefined
      : cloneElement(renderLink ?? <a href={item.href} aria-label={item.label} />, {
          href: item.href,
        })

  return (
    <AutocompletePrimitive.Item
      value={item}
      render={link}
      // The arrows move through the rows, so Tab goes from the search line to the close button.
      tabIndex={-1}
      // Merged outside `variants`, which cannot take Base UI's state-function `className`.
      className={cn(popupItemClasses, "w-full scroll-my-1 gap-2 px-2")}
      // Enter clicks the highlighted row, so a link opens through the router's own handler.
      onClick={() => {
        item.onSelect?.()
        onDone()
      }}
    >
      {item.icon != null && (
        <span className="flex shrink-0 text-ink-muted [:where(&>svg)]:size-4">{item.icon}</span>
      )}
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.hint != null && (
        <span className="shrink-0 truncate pl-4 text-ink-muted tabular-nums">{item.hint}</span>
      )}
      {item.shortcut && (
        <ShortcutKeys keys={item.shortcut} variant="plain" className="pointer-coarse:hidden" />
      )}
    </AutocompletePrimitive.Item>
  )
}

/**
 * The "Search or jump to…" dialog `RailSearch` opens: a search line over groups of rows, each a
 * place to go (`href`) or an action (`onSelect`). The arrows move through the rows, Enter opens
 * the highlighted one and Escape closes the menu. The query filters `groups` by label and
 * keywords. `results` come from the product for the query (a server search), with `loading`
 * while they arrive. `mod+k` opens it from anywhere on the page. On a phone it is a sheet.
 */
export function CommandMenu({
  open,
  onOpenChange,
  groups,
  results = [],
  query: queryProp,
  onQueryChange,
  loading = false,
  shortcut = "mod+k",
  renderLink,
  labels: labelsProp,
}: CommandMenuProps) {
  const labels = { ...COMMAND_MENU_LABELS, ...labelsProp }
  const [ownQuery, setOwnQuery] = useState("")
  const query = queryProp ?? ownQuery
  const visible = [...filterCommandGroups(groups, query), ...results].filter(
    group => group.items.length > 0,
  )

  function setQuery(next: string) {
    setOwnQuery(next)
    onQueryChange?.(next)
  }

  // A hook cannot be skipped, so a menu with no shortcut registers a disabled one.
  useShortcut({
    keys: shortcut === false ? "mod+k" : shortcut,
    label: labels.title,
    group: labels.shortcutGroup,
    enabled: shortcut !== false,
    // A chord such as ⌘K opens the menu from a field too; a single key would fire while typing.
    enableOnFormTags: shortcut !== false && isChord(shortcut),
    handler: () => onOpenChange(true),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      // The query clears once the menu is gone, so the list holds still while it fades.
      onOpenChangeComplete={isOpen => {
        if (!isOpen) setQuery("")
      }}
    >
      <DialogContent
        size="xl"
        hideClose
        instant
        aria-label={labels.title}
        className="flex flex-col overflow-hidden"
      >
        <AutocompletePrimitive.Root
          open
          inline
          items={visible}
          filter={null}
          value={query}
          autoHighlight="always"
          keepHighlight
          itemToStringValue={(item: CommandMenuItem) => item.label}
          onValueChange={(next, details) => {
            // A picked row would fill the search line with its label as the menu closes.
            if (details.reason !== "item-press") setQuery(next)
          }}
        >
          <div className="flex shrink-0 items-center gap-2 border-b px-4 text-ink-muted">
            {loading ? (
              <LoadingIcon aria-hidden className="size-4 shrink-0 animate-spin" />
            ) : (
              <SearchIcon aria-hidden className="size-4 shrink-0" />
            )}
            <AutocompletePrimitive.Input
              aria-label={labels.search}
              placeholder={labels.title}
              // No focus ring, as in `ComboboxSearch`: the focus stays here while the menu is open
              // and the keys move the highlight from here, so a ring would mark nothing.
              className="h-12 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
            />
            <DialogPrimitive.Close
              aria-label={labels.close}
              className="relative flex shrink-0 cursor-pointer rounded-sm text-ink-muted after:absolute after:-inset-2 hover:text-ink"
            >
              <Kbd keys="esc" aria-hidden className="pointer-coarse:hidden" />
              <CancelIcon aria-hidden className="size-4 pointer-fine:hidden" />
            </DialogPrimitive.Close>
          </div>

          <AutocompletePrimitive.List
            aria-busy={loading || undefined}
            className="max-h-[min(24rem,60dvh)] scroll-py-1 overflow-y-auto overscroll-contain p-1 empty:p-0"
          >
            {(group: CommandMenuGroup) => (
              <AutocompletePrimitive.Group key={group.id} items={group.items}>
                {group.label && (
                  <AutocompletePrimitive.GroupLabel className={popupGroupLabelClasses}>
                    {group.label}
                  </AutocompletePrimitive.GroupLabel>
                )}
                <AutocompletePrimitive.Collection>
                  {(item: CommandMenuItem) => (
                    <CommandMenuRow
                      key={item.id}
                      item={item}
                      renderLink={renderLink}
                      onDone={() => onOpenChange(false)}
                    />
                  )}
                </AutocompletePrimitive.Collection>
              </AutocompletePrimitive.Group>
            )}
          </AutocompletePrimitive.List>

          <AutocompletePrimitive.Empty className={cn(popupEmptyClasses, "px-4 py-6 text-center")}>
            {loading ? labels.loading : labels.empty}
          </AutocompletePrimitive.Empty>

          {/* The keys are a pointer's hint: a touch screen has none of them. */}
          <ComboboxFooter className="px-4 pointer-coarse:hidden">
            <ComboboxKeyHint keys={["↑", "↓"]}>{labels.navigate}</ComboboxKeyHint>
            <ComboboxKeyHint keys="↵">{labels.open}</ComboboxKeyHint>
            <ComboboxKeyHint keys="Esc" className="ml-auto">
              {labels.close}
            </ComboboxKeyHint>
          </ComboboxFooter>
        </AutocompletePrimitive.Root>
      </DialogContent>
    </Dialog>
  )
}

export type { CommandMenuGroup, CommandMenuItem }
