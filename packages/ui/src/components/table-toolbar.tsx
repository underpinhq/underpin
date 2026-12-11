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
import { CancelIcon, FilterIcon, PlusCircleIcon } from "../lib/icons"
import { interactiveVariants } from "../lib/interactive"
import { useBelowSm } from "../lib/media"
import { cn } from "../lib/variants"
import { Button } from "./button"
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from "./dialog"
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "./menu"
import { showTooltip, Tooltip } from "./tooltip"

export interface TableFacetOption {
  value: string
  label: ReactNode
}

const FACET_TRIGGER_CLASSES = cn(
  interactiveVariants(),
  "inline-flex h-control items-center gap-1.5 rounded-md border pr-3 pl-2.5 font-medium text-control text-ink",
  "hover:bg-fill-subtle data-popup-open:bg-fill-subtle [&_svg]:size-3.5",
  // Empty, it is a dashed outline with no lift; with a value it is a raised surface.
  "border-dashed border-edge",
  "data-active:border-solid data-active:bg-surface data-active:pr-1.5 data-active:shadow-resting",
)

/** A facet's chosen value, and the folded Filters button's count. */
const PILL_CLASSES = "inline-flex h-5 items-center rounded-sm bg-fill px-1.5 text-xs"

const CHIP_PART_CLASSES = cn(
  interactiveVariants(),
  "inline-flex min-w-0 items-center px-2 outline-offset-[-2px] hover:bg-fill-subtle data-popup-open:bg-fill-subtle",
)

interface ChipPartProps {
  /** The menu that changes this part: `MenuItem`s. Left out, the part is plain text. */
  menu?: ReactNode
  /** Names the part's menu for a screen reader. */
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
    // A clipped, read-only value can also be inspected by keyboard or touch.
    // Open after the trigger has handled its default dismissal on click.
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
  /** A `SearchInput`, 200px wide; on a phone it fills its own row. */
  search?: ReactNode
  /** The filters. On a phone they fold into one Filters button that opens a sheet. */
  children?: ReactNode
  /** The sort picker (only for an order no column shows) and the column picker. */
  end?: ReactNode
  /** The count on the phone's Filters button. */
  activeFilters?: number
  /** Adds a Clear button to the phone's sheet, hidden while `activeFilters` is 0. */
  onClearFilters?: () => void
  /** The Filters button and sheet title. */
  filtersLabel?: string
  /** The count as a screen reader hears it. */
  formatActiveFilters?: (count: number) => string
  /** The sheet's Clear button. */
  clearLabel?: string
  /** The sheet's Done button. */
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

/** The phone's Filters button and the sheet it opens. */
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
          {/* Closing returns focus to the Filters button, which Clear would otherwise unmount. */}
          {onClearFilters && activeFilters !== 0 && (
            <DialogClose onClick={onClearFilters}>{clearLabel}</DialogClose>
          )}
          <DialogClose variant="primary">{doneLabel}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * The row above a table: the search, then the filters, which wrap onto a second row, then the
 * pickers at the end. On a phone the filters fold into one Filters button. Page actions ("New
 * site") belong in the page header, never here.
 */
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
  // `{show && <Facet />}` leaves `false` behind.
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
  /** The field: "Category", "Status". */
  label: string
  options: TableFacetOption[]
  /** The chosen values, empty while the filter is off. */
  value: string[]
  onValueChange: (value: string[]) => void
  /**
   * Whether the reader may pick several values. False for a field the API filters by one value:
   * the rows are radios, and a pick replaces the chosen value and closes the menu.
   */
  multiple?: boolean
  /** What the trigger shows for several values. */
  formatSelected?: (count: number) => string
  clearLabel?: string
}

/**
 * A column filter in the toolbar, 32px like a button. Off, it is a dashed button with a plus;
 * on, it shows the chosen value, or how many are chosen, after a divider. Its menu ticks values
 * on and off, or with `multiple={false}` picks one, and clears the filter. A filter with a
 * relation (is not, contains) is a `TableFilterChip`.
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
  const chosen = options.filter(option => value.includes(option.value))
  const summary = chosen.length === 1 ? chosen[0]?.label : formatSelected(chosen.length)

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
              // Picking the one chosen value again changes nothing, so it writes nothing. A pick
              // from several values (a hand-edited URL) still narrows them to one.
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
  /** The relation: "is", "is not", "contains", "before". */
  operator: ReactNode
  value: ReactNode
  /** The items of each part's menu. A part with none is plain text. */
  fieldMenu?: ReactNode
  operatorMenu?: ReactNode
  valueMenu?: ReactNode
  onRemove: () => void
  removeLabel?: string
  className?: string
}

/**
 * One filter added from the Filter menu: the field, the relation and the value, each opening its
 * own menu, then a cross that removes it. Chips follow the filter buttons and wrap.
 */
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
