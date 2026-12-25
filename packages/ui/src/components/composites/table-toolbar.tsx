"use client"

import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import {
  Children,
  type ComponentProps,
  type ReactNode,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import {
  popupEmptyClasses,
  popupSearchInputClasses,
  popupSearchRowClasses,
} from "../../lib/classes"
import { CancelIcon, FilterIcon, PlusCircleIcon, SearchIcon } from "../../lib/icons"
import { interactiveVariants } from "../../lib/interactive"
import { numberFormat } from "../../lib/intl"
import { useBelowSm } from "../../lib/media"
import { cn } from "../../lib/variants"
import { Button } from "../primitives/button"
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from "../primitives/dialog"
import { passwordManagerAttributes } from "../primitives/input"
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "../primitives/menu"
import { showTooltip, Tooltip } from "../primitives/tooltip"

export interface TableFacetOption {
  value: string
  label: ReactNode
  /** The text a search matches. Set it when `label` is not a string. Defaults to `value` then. */
  textValue?: string
}

/** How many options a facet filter draws at once. A longer list is searched. */
const FACET_OPTION_LIMIT = 50

// Base UI marks the highlighted row of a searched menu as selected, which a checkbox or radio row
// must not carry: a screen reader would hear it as the choice.
const FACET_ROW_ARIA = { "aria-selected": undefined }

const FACET_TRIGGER_CLASSES = cn(
  interactiveVariants(),
  "inline-flex h-control items-center gap-1.5 rounded-md border pr-3 pl-2.5 font-medium text-control text-ink",
  "hover:bg-fill-subtle data-popup-open:bg-fill-subtle [&_svg]:size-3.5",
  "border-dashed border-edge",
  "data-active:border-solid data-active:bg-surface data-active:pr-1.5 data-active:shadow-resting",
)

const PILL_CLASSES = "inline-flex h-5 items-center rounded-sm bg-fill px-1.5 text-xs"

const CHIP_PART_CLASSES = cn(
  interactiveVariants(),
  "inline-flex min-w-0 items-center px-2 outline-offset-[-2px] hover:bg-fill-subtle data-popup-open:bg-fill-subtle",
)

interface ChipPartProps {
  menu?: ReactNode
  label: string
  className?: string
  children: ReactNode
}

function ChipPart({ menu, label, className, children }: ChipPartProps) {
  const id = useId()
  const text = useRef<HTMLSpanElement>(null)
  const [clipped, setClipped] = useState(false)
  useLayoutEffect(() => {
    const node = text.current
    if (!node || typeof ResizeObserver === "undefined") return
    function measure() {
      if (node) setClipped(node.scrollWidth > node.clientWidth)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [children, clipped, menu])

  const content = (
    <span ref={text} className="truncate">
      {children}
    </span>
  )
  if (!menu) {
    if (!clipped) {
      return (
        <span className={cn("inline-flex min-w-0 items-center px-2", className)}>{content}</span>
      )
    }
    // Wait for the trigger’s click dismissal before showing the full value.
    return (
      <Tooltip id={id} tooltip={children} className="wrap-anywhere">
        <button
          type="button"
          className={cn(CHIP_PART_CLASSES, className)}
          onClick={() => queueMicrotask(() => showTooltip(id))}
        >
          {content}
        </button>
      </Tooltip>
    )
  }

  return (
    <Menu>
      <Tooltip tooltip={clipped && children} className="wrap-anywhere">
        <MenuTrigger className={cn(CHIP_PART_CLASSES, className)}>{content}</MenuTrigger>
      </Tooltip>
      <MenuContent label={label} align="start">
        {menu}
      </MenuContent>
    </Menu>
  )
}

interface TableToolbarProps extends Omit<ComponentProps<"div">, "children"> {
  /** Search takes its own row on phones. */
  search?: ReactNode
  children?: ReactNode
  /** Reserve for sort and column pickers. */
  end?: ReactNode
  activeFilters?: number
  /** Shows Clear in the phone sheet when at least one filter is active. */
  onClearFilters?: () => void
  filtersLabel?: string
  /** Screen reader announcement for the active filter count. */
  formatActiveFilters?: (count: number) => string
  clearLabel?: string
  doneLabel?: string
}

type FoldedFiltersProps = Pick<
  TableToolbarProps,
  | "activeFilters"
  | "onClearFilters"
  | "filtersLabel"
  | "formatActiveFilters"
  | "clearLabel"
  | "doneLabel"
  | "children"
>

function FoldedFilters({
  activeFilters,
  onClearFilters,
  filtersLabel = "Filters",
  formatActiveFilters = count => `${count} active`,
  clearLabel = "Clear filters",
  doneLabel = "Done",
  children,
}: FoldedFiltersProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button variant="secondary" prefix={<FilterIcon />}>
            {filtersLabel}
            {!!activeFilters && (
              <>
                <span className="sr-only">, {formatActiveFilters(activeFilters)}</span>
                <span aria-hidden className={cn(PILL_CLASSES, "ml-1.5 tabular-nums")}>
                  {activeFilters}
                </span>
              </>
            )}
          </Button>
        }
      />
      <DialogContent>
        <DialogBody>
          <DialogHeader title={filtersLabel} />
          <div className="flex flex-wrap items-center gap-2">{children}</div>
        </DialogBody>
        <DialogFooter>
          {onClearFilters && activeFilters !== 0 && (
            <DialogClose onClick={onClearFilters}>{clearLabel}</DialogClose>
          )}
          <DialogClose variant="primary">{doneLabel}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Groups table search, filters and display options. On phones, filters open in a sheet. */
export function TableToolbar({
  search,
  children,
  end,
  activeFilters,
  onClearFilters,
  filtersLabel,
  formatActiveFilters,
  clearLabel,
  doneLabel,
  className,
  ...props
}: TableToolbarProps) {
  const phone = useBelowSm()
  // Conditional children can leave `false` entries in the array.
  const hasFilters = Children.toArray(children).length > 0

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)} {...props}>
      {search && <div className="w-50 max-sm:w-full *:w-full">{search}</div>}
      {hasFilters && phone ? (
        <FoldedFilters
          activeFilters={activeFilters}
          onClearFilters={onClearFilters}
          filtersLabel={filtersLabel}
          formatActiveFilters={formatActiveFilters}
          clearLabel={clearLabel}
          doneLabel={doneLabel}
        >
          {children}
        </FoldedFilters>
      ) : (
        children
      )}
      {end && <div className="ml-auto flex items-center gap-2">{end}</div>}
    </div>
  )
}

function readFacetText({ label, textValue, value }: TableFacetOption) {
  return textValue ?? (typeof label === "string" ? label : value)
}

function formatLimitedOptions(shown: number, total: number) {
  const formatter = numberFormat(undefined)
  return `Showing ${formatter.format(shown)} of ${formatter.format(total)}. Search to find more.`
}

interface TableFacetFilterProps {
  label: string
  /** Above 50 options, the menu gets a search field and draws only the first matches. */
  options: TableFacetOption[]
  /** Pass an empty array to clear the filter. */
  value: string[]
  onValueChange: (value: string[]) => void
  /**
   * Defaults to `true`. Set to `false` to replace the selection and close the menu after each
   * pick.
   */
  multiple?: boolean
  formatSelected?: (count: number) => string
  clearLabel?: string
  /** Accessible name of the search field. */
  searchLabel?: string
  searchPlaceholder?: string
  /** Shown when no option matches the search. */
  emptyLabel?: string
  /** The note under a list that leaves out some of its matches. */
  formatLimited?: (shown: number, total: number) => string
}

/**
 * Filters a column by one or more values. Use `TableFilterChip` for conditions such as “contains”.
 */
export function TableFacetFilter({
  label,
  options,
  value,
  onValueChange,
  multiple = true,
  formatSelected = count => `${count} selected`,
  clearLabel = "Clear filter",
  searchLabel = "Search options",
  searchPlaceholder = "Search…",
  emptyLabel = "No options match.",
  formatLimited = formatLimitedOptions,
}: TableFacetFilterProps) {
  // The trigger sits outside the menu, so it stays mounted when the menu gains a search field.
  const [handle] = useState(() => MenuPrimitive.createHandle())
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [pinned, setPinned] = useState(value)
  const [wasLong, setWasLong] = useState(false)
  const noteId = useId()
  const filter = MenuPrimitive.useFilter()

  const isLong = options.length > FACET_OPTION_LIMIT
  if (isLong && !wasLong) setWasLong(true)
  // Options can empty for a moment while they reload. An open search survives that.
  const searchable = isLong || (open && wasLong)

  const chosenValues = new Set(value)
  const chosen = options.filter(option => chosenValues.has(option.value))
  const summary = chosen.length === 1 ? chosen[0]?.label : formatSelected(chosen.length)

  const pinnedFirst = useMemo(() => {
    const pinnedValues = new Set(pinned)
    return [
      ...options.filter(option => pinnedValues.has(option.value)),
      ...options.filter(option => !pinnedValues.has(option.value)),
    ]
  }, [options, pinned])

  const matches = useMemo(() => {
    const term = query.trim()
    return pinnedFirst.filter(option => filter.contains(readFacetText(option), term))
  }, [pinnedFirst, query, filter])

  const shown = searchable ? matches.slice(0, FACET_OPTION_LIMIT + pinned.length) : options

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (!nextOpen) return
    setQuery("")
    setPinned(value)
    setWasLong(isLong)
  }

  function toggle(option: TableFacetOption, checked: boolean) {
    const next = checked
      ? [...value, option.value]
      : value.filter(chosenValue => chosenValue !== option.value)
    // A pick ends the search, and the new choice could be far down the full list.
    if (query) {
      setQuery("")
      setPinned(next)
    }
    onValueChange(next)
  }

  const items = multiple ? (
    shown.map(option => (
      <MenuCheckboxItem
        key={option.value}
        {...FACET_ROW_ARIA}
        checked={chosenValues.has(option.value)}
        onCheckedChange={checked => toggle(option, checked)}
      >
        {searchable ? <span className="truncate">{option.label}</span> : option.label}
      </MenuCheckboxItem>
    ))
  ) : (
    <MenuRadioGroup
      value={chosen[0]?.value ?? null}
      onValueChange={(picked: string) => {
        // A hand-edited URL can supply several values even in single-selection mode.
        if (value.length === 1 && value[0] === picked) return
        onValueChange([picked])
      }}
    >
      {shown.map(option => (
        <MenuRadioItem key={option.value} value={option.value} closeOnClick {...FACET_ROW_ARIA}>
          {searchable ? <span className="truncate">{option.label}</span> : option.label}
        </MenuRadioItem>
      ))}
    </MenuRadioGroup>
  )

  return (
    <>
      <MenuTrigger
        handle={handle}
        data-active={chosen.length > 0 ? "" : undefined}
        className={FACET_TRIGGER_CLASSES}
      >
        <PlusCircleIcon className="text-ink-secondary" />
        {label}
        {chosen.length > 0 && (
          <>
            <span aria-hidden className="h-4 w-px bg-edge" />
            <span className={PILL_CLASSES}>{summary}</span>
          </>
        )}
      </MenuTrigger>
      {searchable ? (
        <MenuPrimitive.FilterProvider
          autoHighlight
          filter={null}
          value={query}
          onValueChange={(next, details) => {
            // Keep the matches in place while the popup fades out. Opening clears the search.
            if (details.reason !== "popup-close") setQuery(next)
          }}
        >
          <Menu handle={handle} open={open} onOpenChange={handleOpenChange}>
            <MenuContent label={label} align="start" className="w-64 overflow-hidden p-0">
              <div className={popupSearchRowClasses}>
                <SearchIcon aria-hidden className="size-4 shrink-0" />
                <MenuPrimitive.Input
                  aria-label={searchLabel}
                  aria-describedby={noteId}
                  placeholder={searchPlaceholder}
                  className={popupSearchInputClasses}
                  {...passwordManagerAttributes()}
                />
              </div>
              <MenuPrimitive.Empty className={popupEmptyClasses}>{emptyLabel}</MenuPrimitive.Empty>
              <MenuPrimitive.List
                aria-label={label}
                className="max-h-72 overflow-y-auto overscroll-contain p-1 empty:p-0"
              >
                {items}
              </MenuPrimitive.List>
              <output
                id={noteId}
                className="block border-t px-3 py-2 text-ink-muted text-xs empty:border-0 empty:p-0"
              >
                {shown.length < matches.length && formatLimited(shown.length, matches.length)}
              </output>
              {chosen.length > 0 && (
                <div className="border-t p-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      onValueChange([])
                      setOpen(false)
                    }}
                  >
                    {clearLabel}
                  </Button>
                </div>
              )}
            </MenuContent>
          </Menu>
        </MenuPrimitive.FilterProvider>
      ) : (
        <Menu handle={handle} open={open} onOpenChange={handleOpenChange}>
          <MenuContent label={label} align="start">
            {items}
            {chosen.length > 0 && (
              <>
                <MenuSeparator />
                <MenuItem onClick={() => onValueChange([])}>{clearLabel}</MenuItem>
              </>
            )}
          </MenuContent>
        </Menu>
      )}
    </>
  )
}

interface TableFilterChipProps {
  field: ReactNode
  operator: ReactNode
  value: ReactNode
  fieldMenu?: ReactNode
  operatorMenu?: ReactNode
  valueMenu?: ReactNode
  onRemove: () => void
  removeLabel?: string
  className?: string
}

/** Shows a removable filter. Supply menus for the parts users can edit. */
export function TableFilterChip({
  field,
  operator,
  value,
  fieldMenu,
  operatorMenu,
  valueMenu,
  onRemove,
  removeLabel = "Remove filter",
  className,
}: TableFilterChipProps) {
  return (
    <span
      className={cn(
        "inline-flex h-control max-w-full items-stretch divide-x divide-edge-subtle overflow-clip rounded-md border bg-surface text-control shadow-resting",
        className,
      )}
    >
      <ChipPart menu={fieldMenu} label="Field" className="ps-2.5 text-ink-secondary">
        {field}
      </ChipPart>
      <ChipPart menu={operatorMenu} label="Relation" className="text-ink-muted">
        {operator}
      </ChipPart>
      <ChipPart
        menu={valueMenu}
        label="Value"
        className="min-w-10 shrink-[999] font-medium text-ink"
      >
        {value}
      </ChipPart>
      <button
        type="button"
        aria-label={removeLabel}
        className={cn(
          CHIP_PART_CLASSES,
          "w-7 shrink-0 justify-center px-0 text-ink-muted hover:text-ink",
        )}
        onClick={onRemove}
      >
        <CancelIcon className="size-3" />
      </button>
    </span>
  )
}
