"use client"

import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import {
  cloneElement,
  type ComponentProps,
  createContext,
  type ReactElement,
  type ReactNode,
  use,
  useState,
} from "react"
import { popupEmptyClasses, popupGroupLabelClasses, popupItemClasses } from "../lib/classes"
import {
  type CommandMenuOption,
  type CommandMenuOptionGroup,
  filterCommandGroups,
} from "../lib/command-menu"
import { CancelIcon, LoadingIcon, SearchIcon } from "../lib/icons"
import { useShortcut } from "../lib/shortcuts"
import { cn } from "../lib/variants"
import { ComboboxFooter, ComboboxKeyHint } from "./combobox"
import { Dialog, DialogContent } from "./dialog"
import { ShortcutKeys } from "./shortcut-keys"

/** The menu's words, each a prop so a product can translate them. */
export interface CommandMenuLabels {
  /** The dialog's accessible name and the search line's placeholder. */
  title: string
  /** The search line's own name, read when it takes focus. */
  search: string
  /** Shown while nothing matches the query: a fixed line, or one written from the query. */
  empty: string | ((query: string) => string)
  /** Shown while `loading` and nothing has arrived yet. */
  loading: string
  /** Shown when `error` is `true`: the search behind `results` failed. */
  error: string
  close: string
  /** The footer's hints. */
  navigate: string
  open: string
  /** The section the opening shortcut is listed under in the shortcuts dialog. */
  shortcutGroup: string
}

/** What the empty line reads from. */
interface EmptyLineState {
  query: string
  loading: boolean
  error: boolean | string
}

interface CommandMenuContextValue {
  close: () => void
  renderLink?: ReactElement<ComponentProps<"a">>
}

interface CommandMenuDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The groups the list renders, as given: filter them yourself, as `CommandMenu` does. */
  items: readonly CommandMenuOptionGroup[]
  /** The query. Left out, the menu keeps its own. It clears once the menu has closed. */
  query?: string
  onQueryChange?: (query: string) => void
  /** The dialog's accessible name, also the shortcut's name in the shortcuts dialog. */
  label: string
  /**
   * The key that opens the menu from anywhere on the page, `mod+k` by default, or `false` for a
   * page that opens the menu some other way.
   */
  shortcut?: string | false
  /** The section the shortcut is listed under in the shortcuts dialog. */
  shortcutGroup?: string
  /**
   * The link a row with an `href` renders, such as a router's (`<RouterRowLink />` from
   * `@underpin/ui/router`); it receives the `href`. Defaults to a plain `<a>`.
   */
  renderLink?: ReactElement<ComponentProps<"a">>
  /** The search line, the list, the empty line and the footer. */
  children: ReactNode
}

interface CommandMenuInputProps extends AutocompletePrimitive.Input.Props {
  /** While results load: a spinner takes the search glyph's place. */
  loading?: boolean
  /** The name of the X that closes the menu on a touch screen. */
  closeLabel?: string
}

interface CommandMenuItemProps extends Omit<AutocompletePrimitive.Item.Props, "prefix"> {
  /** Where the row goes. Rendered as a link, through the menu's `renderLink`. */
  href?: string
  /**
   * A 16px glyph before the label. A 20px avatar or favicon also fits: it overhangs the glyph
   * column by 2px on each side, so the labels still line up.
   */
  prefix?: ReactNode
  /** Quieter text right after the label, such as a site's domain. */
  detail?: ReactNode
  /** The row's end: a hint, a badge, a `CommandMenuShortcut`. */
  suffix?: ReactNode
}

interface CommandMenuHintProps extends ComponentProps<"span"> {}

interface CommandMenuShortcutProps {
  /** The keys, such as `"mod+1"`. A label only: register the key itself with `useShortcut`. */
  keys: string
}

interface CommandMenuFooterProps extends ComponentProps<"div"> {
  /** The hints' words, English by default. */
  labels?: Partial<Pick<CommandMenuLabels, "navigate" | "open" | "close">>
}

export interface CommandMenuProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The rows the menu holds, filtered by the query as the reader types: navigation, actions. */
  groups: readonly CommandMenuOptionGroup[]
  /**
   * Rows found for the query elsewhere, such as a server search, shown after the matches as
   * given. Filter them yourself from `query`.
   */
  results?: readonly CommandMenuOptionGroup[]
  /** The query, for a menu that loads `results` from it. Left out, the menu keeps its own. */
  query?: string
  onQueryChange?: (query: string) => void
  /** While `results` load: a spinner leads the search line, and an empty list says so. */
  loading?: boolean
  /**
   * The search behind `results` failed, such as a server error or an ended session. `true` says
   * `labels.error`, a string says itself. It hides `results` and takes the empty line's place,
   * so a failed search never reads as "No results". `loading` still wins while a retry runs.
   */
  error?: boolean | string
  /**
   * The key that opens the menu from anywhere on the page, `mod+k` by default. Pass the same
   * key to `RailSearch`'s `keys`, or `false` for a page that opens the menu some other way.
   */
  shortcut?: string | false
  /** The link a row with an `href` renders, as in `CommandMenuDialog`. */
  renderLink?: ReactElement<ComponentProps<"a">>
  /** The menu's words, English by default. */
  labels?: Partial<CommandMenuLabels>
}

const COMMAND_MENU_LABELS: CommandMenuLabels = {
  title: "Search or jump to…",
  search: "Search",
  empty: query => (query.trim() ? `No results for “${query.trim()}”` : "No results found."),
  loading: "Searching…",
  error: "Search failed. Try again.",
  close: "Close",
  navigate: "Navigate",
  open: "Open",
  shortcutGroup: "General",
}

/** Modifiers that make a key a chord, which typing in a field never produces by accident. */
const CHORD_MODIFIERS = ["mod", "ctrl", "alt", "meta"]

const CommandMenuContext = createContext<CommandMenuContextValue | null>(null)

/** Whether a key string holds a modifier, so it may fire while the reader types in a field. */
function isChord(keys: string) {
  return keys
    .toLowerCase()
    .split("+")
    .some(part => CHORD_MODIFIERS.includes(part.trim()))
}

/** The empty list's line: the loading label, the error, or the empty label for the query. */
function formatEmpty(labels: CommandMenuLabels, { query, loading, error }: EmptyLineState) {
  if (loading) return labels.loading
  if (error) return error === true ? labels.error : error
  return typeof labels.empty === "function" ? labels.empty(query) : labels.empty
}

function useCommandMenu() {
  const context = use(CommandMenuContext)
  if (!context) throw new Error("A command menu part must sit inside `CommandMenuDialog`.")
  return context
}

/**
 * The menu itself: a dialog pinned near the top that wears a popup's surface, holding a search
 * line over a list. The arrows move through the rows, Enter opens the highlighted one and Escape
 * closes the menu. The first row stays highlighted as the query changes. On a phone it is a
 * sheet. Compose it from `CommandMenuInput`, `CommandMenuList`, `CommandMenuEmpty` and
 * `CommandMenuFooter`, or take `CommandMenu`, which composes them from data.
 */
function CommandMenuDialog({
  open,
  onOpenChange,
  items,
  query: queryProp,
  onQueryChange,
  label,
  shortcut = "mod+k",
  shortcutGroup = COMMAND_MENU_LABELS.shortcutGroup,
  renderLink,
  children,
}: CommandMenuDialogProps) {
  const [ownQuery, setOwnQuery] = useState("")
  const query = queryProp ?? ownQuery

  function setQuery(next: string) {
    setOwnQuery(next)
    onQueryChange?.(next)
  }

  // A hook cannot be skipped, so a menu with no shortcut registers a disabled one.
  useShortcut({
    keys: shortcut === false ? "mod+k" : shortcut,
    label,
    group: shortcutGroup,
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
        hideClose
        instant
        aria-label={label}
        // A popup's surface rather than a dialog's: the menu is a dropdown with a search line. The
        // `sm:` prefix leaves the phone's sheet, which opens under `sm`, with its own.
        className="flex flex-col overflow-hidden sm:max-w-140 sm:border-edge-float sm:bg-overlay sm:shadow-overlay"
      >
        <CommandMenuContext value={{ close: () => onOpenChange(false), renderLink }}>
          <AutocompletePrimitive.Root
            open
            inline
            items={items}
            filter={null}
            value={query}
            autoHighlight="always"
            keepHighlight
            itemToStringValue={(item: CommandMenuOption) => item.label}
            onValueChange={(next, details) => {
              // A picked row would fill the search line with its label as the menu closes.
              if (details.reason !== "item-press") setQuery(next)
            }}
          >
            {children}
          </AutocompletePrimitive.Root>
        </CommandMenuContext>
      </DialogContent>
    </Dialog>
  )
}

/** The search line: a glyph, the field, and on a touch screen an X that closes the menu. */
function CommandMenuInput({
  loading = false,
  closeLabel = COMMAND_MENU_LABELS.close,
  className,
  ...props
}: CommandMenuInputProps) {
  return (
    <div className="flex shrink-0 items-center gap-2.5 border-b px-5 text-ink-muted">
      {loading ? (
        <LoadingIcon aria-hidden className="size-4 shrink-0 animate-spin" />
      ) : (
        <SearchIcon aria-hidden className="size-4 shrink-0" />
      )}
      <AutocompletePrimitive.Input
        // No focus ring, as in `ComboboxSearch`: the focus stays here while the menu is open and
        // the keys move the highlight from here, so a ring would mark nothing.
        className={cn(
          "h-12 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted",
          className,
        )}
        {...props}
      />
      {/* Escape closes the menu where a keyboard is, as the footer says; a touch screen gets an X. */}
      <DialogPrimitive.Close
        aria-label={closeLabel}
        className="relative flex shrink-0 cursor-pointer rounded-sm text-ink-muted after:absolute after:-inset-2 hover:text-ink pointer-fine:hidden"
      >
        <CancelIcon aria-hidden className="size-4" />
      </DialogPrimitive.Close>
    </div>
  )
}

/** The scrolling list of groups, 4px apart. */
function CommandMenuList({ className, ...props }: AutocompletePrimitive.List.Props) {
  return (
    <AutocompletePrimitive.List
      className={cn(
        "flex max-h-[min(24rem,60dvh)] scroll-py-2 flex-col gap-1 overflow-y-auto overscroll-contain p-2 empty:p-0",
        className,
      )}
      {...props}
    />
  )
}

/** A run of rows; pass its `items` and render them through a `CommandMenuCollection`. */
function CommandMenuGroup(props: AutocompletePrimitive.Group.Props) {
  return <AutocompletePrimitive.Group {...props} />
}

/** The muted heading above a group's rows. */
function CommandMenuGroupLabel({ className, ...props }: AutocompletePrimitive.GroupLabel.Props) {
  return (
    <AutocompletePrimitive.GroupLabel
      className={cn(popupGroupLabelClasses, "px-3 pt-2.5 pb-1.5", className)}
      {...props}
    />
  )
}

/** Renders a group's items, one call of its child function per item. */
function CommandMenuCollection(props: AutocompletePrimitive.Collection.Props) {
  return <AutocompletePrimitive.Collection {...props} />
}

/**
 * One row, 32px: the `prefix` glyph, the label (`children`), a quieter `detail`, then the
 * `suffix`. A row with an `href` is a link through the menu's `renderLink`; any row closes the
 * menu once picked, after its own `onClick`. `disabled` fades it, and Enter there does nothing.
 */
function CommandMenuItem({
  href,
  prefix,
  detail,
  suffix,
  className,
  children,
  onClick,
  ...props
}: CommandMenuItemProps) {
  const { close, renderLink } = useCommandMenu()
  // The row renders into the link, so the row's children are its text.
  // oxlint-disable-next-line jsx-a11y/control-has-associated-label
  const plainLink = <a href={href} />
  const link = href === undefined ? undefined : cloneElement(renderLink ?? plainLink, { href })

  return (
    <AutocompletePrimitive.Item
      render={link}
      // The arrows move through the rows, so Tab leaves the search line instead of walking them.
      tabIndex={-1}
      // Merged outside `variants`, which cannot take Base UI's state-function `className`.
      className={cn(popupItemClasses, "w-full scroll-my-2 gap-2.5 px-3 py-2", className)}
      // Enter clicks the highlighted row, so a link opens through the router's own handler.
      onClick={event => {
        onClick?.(event)
        close()
      }}
      {...props}
    >
      {/* A 16px box centring its content, so a 20px avatar overhangs it evenly on every side. */}
      {prefix != null && (
        <span className="flex size-4 shrink-0 items-center justify-center text-ink-muted [:where(&>svg)]:size-4">
          {prefix}
        </span>
      )}
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="min-w-0 truncate">{children}</span>
        {/* The detail gives way first: it shrinks a hundred times faster than the label. */}
        {detail != null && (
          <span className="min-w-0 shrink-100 truncate text-ink-muted opacity-70">{detail}</span>
        )}
      </span>
      {suffix}
    </AutocompletePrimitive.Item>
  )
}

/**
 * Muted text at a row's end, such as a type or a count. A flex row, so a small node in it (a
 * badge) centres on the row instead of sitting on the text's baseline and growing the row.
 */
function CommandMenuHint({ className, ...props }: CommandMenuHintProps) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-1 truncate pl-4 text-ink-muted tabular-nums",
        className,
      )}
      {...props}
    />
  )
}

/** A row's shortcut, the letters alone; a touch screen has no keys, so it shows none. */
function CommandMenuShortcut({ keys }: CommandMenuShortcutProps) {
  return <ShortcutKeys keys={keys} variant="plain" className="pointer-coarse:hidden" />
}

/** The line shown while the list is empty: nothing matches, or results are still on the way. */
function CommandMenuEmpty({ className, ...props }: AutocompletePrimitive.Empty.Props) {
  return (
    <AutocompletePrimitive.Empty
      className={cn(popupEmptyClasses, "px-4 py-8 text-center", className)}
      {...props}
    />
  )
}

/** The strip under the list naming the arrows, Enter and Escape. A touch screen has none. */
function CommandMenuFooter({ labels: labelsProp, className, ...props }: CommandMenuFooterProps) {
  const labels = { ...COMMAND_MENU_LABELS, ...labelsProp }

  return (
    <ComboboxFooter
      className={cn("gap-x-4 px-5 py-2.5 pointer-coarse:hidden", className)}
      {...props}
    >
      <ComboboxKeyHint keys={["↑", "↓"]}>{labels.navigate}</ComboboxKeyHint>
      <ComboboxKeyHint keys="↵">{labels.open}</ComboboxKeyHint>
      <ComboboxKeyHint keys="Esc" className="ml-auto">
        {labels.close}
      </ComboboxKeyHint>
    </ComboboxFooter>
  )
}

/**
 * The "Search or jump to…" menu `RailSearch` opens, composed from data: groups of rows, each a
 * place to go (`href`) or an action (`onSelect`). The query filters `groups` by label, detail and
 * keywords. `results` come from the product for the query (a server search), with `loading`
 * while they arrive and `error` when the search fails. `mod+k` opens it from anywhere on the
 * page. For rows data cannot describe, compose `CommandMenuDialog` and its parts instead.
 */
function CommandMenu({
  open,
  onOpenChange,
  groups,
  results = [],
  query: queryProp,
  onQueryChange,
  loading = false,
  error = false,
  shortcut,
  renderLink,
  labels: labelsProp,
}: CommandMenuProps) {
  const labels = { ...COMMAND_MENU_LABELS, ...labelsProp }
  const [ownQuery, setOwnQuery] = useState("")
  const query = queryProp ?? ownQuery
  // A failed search's results belong to an earlier query, so they leave with the error.
  const found = error ? [] : results
  const visible = [...filterCommandGroups(groups, query), ...found].filter(
    group => group.items.length > 0,
  )

  function setQuery(next: string) {
    setOwnQuery(next)
    onQueryChange?.(next)
  }

  return (
    <CommandMenuDialog
      open={open}
      onOpenChange={onOpenChange}
      items={visible}
      query={query}
      onQueryChange={setQuery}
      label={labels.title}
      shortcut={shortcut}
      shortcutGroup={labels.shortcutGroup}
      renderLink={renderLink}
    >
      <CommandMenuInput
        aria-label={labels.search}
        placeholder={labels.title}
        loading={loading}
        closeLabel={labels.close}
      />

      <CommandMenuList aria-busy={loading || undefined}>
        {(group: CommandMenuOptionGroup) => (
          <CommandMenuGroup key={group.id} items={group.items}>
            {group.label && <CommandMenuGroupLabel>{group.label}</CommandMenuGroupLabel>}
            <CommandMenuCollection>
              {(item: CommandMenuOption) => (
                <CommandMenuItem
                  key={item.id}
                  value={item}
                  href={item.href}
                  disabled={item.disabled}
                  prefix={item.icon}
                  detail={item.detail}
                  suffix={
                    <>
                      {item.hint != null && <CommandMenuHint>{item.hint}</CommandMenuHint>}
                      {item.shortcut && <CommandMenuShortcut keys={item.shortcut} />}
                    </>
                  }
                  onClick={item.onSelect}
                >
                  {item.label}
                </CommandMenuItem>
              )}
            </CommandMenuCollection>
          </CommandMenuGroup>
        )}
      </CommandMenuList>

      <CommandMenuEmpty>{formatEmpty(labels, { query, loading, error })}</CommandMenuEmpty>
      <CommandMenuFooter labels={labels} />
    </CommandMenuDialog>
  )
}

export {
  CommandMenu,
  CommandMenuCollection,
  CommandMenuDialog,
  CommandMenuEmpty,
  CommandMenuFooter,
  CommandMenuGroup,
  CommandMenuGroupLabel,
  CommandMenuHint,
  CommandMenuInput,
  CommandMenuItem,
  CommandMenuList,
  CommandMenuShortcut,
}

export type { CommandMenuOption, CommandMenuOptionGroup }
