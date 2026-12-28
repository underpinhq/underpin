"use client"

import {
  Children,
  type ComponentProps,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { CancelIcon, FilterIcon, PlusCircleIcon } from "../../lib/icons"
import { interactiveVariants } from "../../lib/interactive"
import { numberFormat } from "../../lib/intl"
import { useBelowSm } from "../../lib/media"
import { cn } from "../../lib/variants"
import { Button } from "../primitives/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxSearch,
  ComboboxTrigger,
} from "../primitives/combobox"
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from "../primitives/dialog"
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
  /** The text a search matches. Set it when `label` is not a string. */
  textValue?: string
}

/** A facet with more options than this is searched, and draws only this many at once. */
const FACET_OPTION_LIMIT = 50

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

interface TableFacetFilterProps {
  label: string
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
}

/**
 * Filters a column by one or more values. Use `TableFilterChip` for conditions such as “contains”.
 * Above 50 options, the list gets a search field and draws only the first matches.
 */
export function TableFacetFilter({
  label,
  options,
  value,
  onValueChange,
  multiple = true,
  formatSelected = count => `${count} selected`,
  clearLabel = "Clear filter",
}: TableFacetFilterProps) {
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(value)
  const chosen = options.filter(option => value.includes(option.value))
  const summary = chosen.length === 1 ? chosen[0]?.label : formatSelected(chosen.length)

  if (options.length > FACET_OPTION_LIMIT) {
    const optionsByValue = new Map(options.map(option => [option.value, option]))
    const pinnedValues = pinned.filter(id => optionsByValue.has(id))

    return (
      <Combobox<string, boolean>
        multiple={multiple}
        autoHighlight
        items={[...new Set([...pinnedValues, ...optionsByValue.keys()])]}
        limit={FACET_OPTION_LIMIT + pinnedValues.length}
        itemToStringLabel={id => {
          const option = optionsByValue.get(id)
          return option?.textValue ?? (typeof option?.label === "string" ? option.label : id)
        }}
        value={multiple ? value : (chosen[0]?.value ?? null)}
        onValueChange={next => {
          // Base UI picks by typing on a closed single-value trigger. A filter must not.
          if (!open || (value.length === 1 && value[0] === next)) return
          onValueChange([next ?? []].flat())
        }}
        onInputValueChange={(_text, details) => {
          // Keep the search after a pick, so several matches can be picked in a row.
          if (details.reason === "input-clear" && details.isItemPress) details.cancel()
        }}
        open={open}
        onOpenChange={nextOpen => {
          setOpen(nextOpen)
          if (nextOpen) setPinned(value)
        }}
      >
        <ComboboxTrigger
          variant="button"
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
        </ComboboxTrigger>
        <ComboboxContent align="start" aria-label={label} className="w-64">
          <ComboboxSearch
            aria-label={`Search ${label}`}
            placeholder={`Search ${numberFormat(undefined).format(options.length)} options…`}
          />
          <ComboboxEmpty>No options match.</ComboboxEmpty>
          <ComboboxList aria-label={label} className="max-h-72">
            {(id: string) => (
              <ComboboxItem key={id} value={id}>
                {optionsByValue.get(id)?.label}
              </ComboboxItem>
            )}
          </ComboboxList>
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
        </ComboboxContent>
      </Combobox>
    )
  }

  return (
    <Menu>
      <MenuTrigger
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
      <MenuContent label={label} align="start">
        {multiple ? (
          options.map(option => (
            <MenuCheckboxItem
              key={option.value}
              checked={value.includes(option.value)}
              onCheckedChange={checked =>
                onValueChange(
                  checked
                    ? [...value, option.value]
                    : value.filter(chosenValue => chosenValue !== option.value),
                )
              }
            >
              {option.label}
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
            {options.map(option => (
              <MenuRadioItem key={option.value} value={option.value} closeOnClick>
                {option.label}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        )}
        {chosen.length > 0 && (
          <>
            <MenuSeparator />
            <MenuItem onClick={() => onValueChange([])}>{clearLabel}</MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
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
