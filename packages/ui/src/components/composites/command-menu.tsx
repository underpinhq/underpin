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
import { popupEmptyClasses, popupGroupLabelClasses, popupItemClasses } from "../../lib/classes"
import {
  type CommandMenuOption,
  type CommandMenuOptionGroup,
  filterCommandGroups,
} from "../../lib/command-menu"
import { CancelIcon, LoadingIcon, SearchIcon } from "../../lib/icons"
import { mergeClassName } from "../../lib/merge-class-name"
import { useShortcut } from "../../lib/shortcuts"
import { cn } from "../../lib/variants"
import { ComboboxFooter, ComboboxKeyHint } from "../primitives/combobox"
import { Dialog, DialogContent } from "../primitives/dialog"
import { ShortcutKeys } from "../primitives/shortcut-keys"

export interface CommandMenuLabels {
  /** Names the dialog and supplies the search placeholder. */
  title: string
  /** Accessible name for the search field. */
  search: string
  empty: string | ((query: string) => string)
  loading: string
  error: string
  close: string
  navigate: string
  open: string
  /** Section in the shortcuts dialog. */
  shortcutGroup: string
}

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
  /** Filter groups before passing them to the dialog. */
  items: readonly CommandMenuOptionGroup[]
  /** Omit to let the menu manage the query and clear it after closing. */
  query?: string
  onQueryChange?: (query: string) => void
  /** Names the dialog and its shortcut. */
  label: string
  /** Defaults to `mod+k`. Pass `false` to disable the shortcut. */
  shortcut?: string | false
  shortcutGroup?: string
  /** Pass a router link to receive each row’s `href`. Defaults to `<a>`. */
  renderLink?: ReactElement<ComponentProps<"a">>
  children: ReactNode
}

interface CommandMenuInputProps extends AutocompletePrimitive.Input.Props {
  loading?: boolean
  /** Accessible name for the close button on touch screens. */
  closeLabel?: string
}

interface CommandMenuItemProps extends Omit<AutocompletePrimitive.Item.Props, "prefix"> {
  /** Uses the menu’s `renderLink`. */
  href?: string
  /** Fits a 16px icon or 20px avatar. */
  prefix?: ReactNode
  /** Secondary text beside the label, such as a domain. */
  detail?: ReactNode
  suffix?: ReactNode
}

interface CommandMenuHintProps extends ComponentProps<"span"> {}

interface CommandMenuShortcutProps {
  /** Displays the keys. Register the shortcut separately with `useShortcut`. */
  keys: string
}

interface CommandMenuFooterProps extends ComponentProps<"div"> {
  labels?: Partial<Pick<CommandMenuLabels, "navigate" | "open" | "close">>
}

export interface CommandMenuProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Filters rows by label, detail and keywords as users type. */
  groups: readonly CommandMenuOptionGroup[]
  /** Appends results after local matches. Filter these yourself using `query`. */
  results?: readonly CommandMenuOptionGroup[]
  /** Control the query to fetch results as users type. */
  query?: string
  onQueryChange?: (query: string) => void
  /** Shows a spinner and a loading message when the list is empty. */
  loading?: boolean
  /**
   * Hides stale results. Use `true` for `labels.error` or pass a message. `loading` takes
   * precedence.
   */
  error?: boolean | string
  /** Defaults to `mod+k`. Match `RailSearch`’s `keys` or pass `false` to disable the shortcut. */
  shortcut?: string | false
  /** Pass a router link to receive each row’s `href`. Defaults to `<a>`. */
  renderLink?: ReactElement<ComponentProps<"a">>
  /** Overrides the English labels. */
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

const CHORD_MODIFIERS = ["mod", "ctrl", "alt", "meta"]

const CommandMenuContext = createContext<CommandMenuContextValue | null>(null)

function isChord(keys: string) {
  return keys
    .toLowerCase()
    .split("+")
    .some(part => CHORD_MODIFIERS.includes(part.trim()))
}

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
 * Compose a custom menu from a search field, list, empty state and footer. Arrow keys move the
 * highlight and Enter selects a row.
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

  useShortcut({
    keys: shortcut === false ? "mod+k" : shortcut,
    label,
    group: shortcutGroup,
    enabled: shortcut !== false,
    // Single keys would open the menu while the user types.
    enableOnFormTags: shortcut !== false && isChord(shortcut),
    handler: () => onOpenChange(true),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      // Clear after closing so results stay in place during the fade.
      onOpenChangeComplete={isOpen => {
        if (!isOpen) setQuery("")
      }}
    >
      <DialogContent
        hideClose
        instant
        aria-label={label}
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
              // Prevent the selected label from replacing the query as the menu closes.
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
        className={mergeClassName(
          className,
          "h-12 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted",
        )}
        {...props}
      />
      <DialogPrimitive.Close
        aria-label={closeLabel}
        className="relative flex shrink-0 cursor-pointer rounded-sm text-ink-muted after:absolute after:-inset-2 hover:text-ink pointer-fine:hidden"
      >
        <CancelIcon aria-hidden className="size-4" />
      </DialogPrimitive.Close>
    </div>
  )
}

function CommandMenuList({ className, ...props }: AutocompletePrimitive.List.Props) {
  return (
    <AutocompletePrimitive.List
      className={mergeClassName(
        className,
        "flex max-h-[min(24rem,60dvh)] scroll-py-2 flex-col gap-1 overflow-y-auto overscroll-contain p-2 empty:p-0",
      )}
      {...props}
    />
  )
}

/** Render each group’s `items` through `CommandMenuCollection`. */
function CommandMenuGroup(props: AutocompletePrimitive.Group.Props) {
  return <AutocompletePrimitive.Group {...props} />
}

function CommandMenuGroupLabel({ className, ...props }: AutocompletePrimitive.GroupLabel.Props) {
  return (
    <AutocompletePrimitive.GroupLabel
      className={mergeClassName(className, popupGroupLabelClasses, "px-3 pt-2.5 pb-1.5")}
      {...props}
    />
  )
}

function CommandMenuCollection(props: AutocompletePrimitive.Collection.Props) {
  return <AutocompletePrimitive.Collection {...props} />
}

/** Runs `onClick` before closing the menu. Supply `href` for navigation. */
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
      // Arrow keys move through rows, so Tab can leave the search field.
      tabIndex={-1}
      className={mergeClassName(
        className,
        popupItemClasses,
        "min-h-8 w-full scroll-my-2 gap-2.5 px-3 py-1.5",
      )}
      // Let the router handle Enter as a link click.
      onClick={event => {
        onClick?.(event)
        close()
      }}
      {...props}
    >
      {prefix != null && (
        <span className="flex size-4 shrink-0 items-center justify-center text-ink-muted [:where(&>svg)]:size-4">
          {prefix}
        </span>
      )}
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="min-w-0 truncate">{children}</span>
        {/* Shrink the detail first to preserve the label. */}
        {detail != null && (
          <span className="min-w-0 shrink-100 truncate text-ink-muted">{detail}</span>
        )}
      </span>
      {suffix}
    </AutocompletePrimitive.Item>
  )
}

/** Use for a type or count at the end of a row. */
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

/** Hides keyboard shortcuts on touch screens. */
function CommandMenuShortcut({ keys }: CommandMenuShortcutProps) {
  return <ShortcutKeys keys={keys} variant="plain" className="pointer-coarse:hidden" />
}

function CommandMenuEmpty({ className, ...props }: AutocompletePrimitive.Empty.Props) {
  return (
    <AutocompletePrimitive.Empty
      className={mergeClassName(className, popupEmptyClasses, "px-4 py-8 text-center")}
      {...props}
    />
  )
}

/** Shows navigation keys on devices with a fine pointer. */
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
 * Search links and actions from the keyboard with `mod+k`. Use `CommandMenuDialog` for custom
 * rows.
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
  // Discard earlier results when a new search fails.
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
