"use client"

import { useEffect, useRef } from "react"
import {
  DayPicker,
  type ChevronProps,
  type DateLibOptions,
  type DayButtonProps,
  type DayPickerProps,
  type Modifiers,
} from "react-day-picker"
import { ChevronLeftIcon, ChevronRightIcon } from "../../lib/icons"
import { dateFormat } from "../../lib/intl"
import { cn } from "../../lib/variants"

const navButton =
  "row-start-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-fill-subtle hover:text-ink aria-disabled:opacity-40"

function Chevron({ orientation, className }: ChevronProps) {
  const Icon = orientation === "left" ? ChevronLeftIcon : ChevronRightIcon
  return <Icon className={cn("size-3.5", className)} />
}

function DayButton({ day: _day, modifiers, className, ...props }: DayButtonProps) {
  // Follow the day picker’s focus flag so arrow keys move browser focus.
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (modifiers.focused) ref.current?.focus()
  }, [modifiers.focused])

  // A date can appear in two grids. Highlight it only in its own month.
  const filled = modifiers.selected && !modifiers.range_middle && !modifiers.outside

  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        // Keep height separate because a fluid width override would replace `size-8`.
        "relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-xs",
        "disabled:opacity-40",
        filled
          ? "bg-ink font-medium text-ink-inverse"
          : "text-ink-secondary hover:bg-fill-subtle hover:text-ink",
        modifiers.range_middle && "font-medium text-ink",
        modifiers.outside && !filled && "text-ink-muted",
        modifiers.today &&
          "font-medium after:absolute after:bottom-1 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-current",
        className,
      )}
      {...props}
    />
  )
}

// Use the visible numeral in the accessible name so voice commands like “click 23” work.
function labelDayButton(date: Date, modifiers: Modifiers, options?: DateLibOptions) {
  let label = dateFormat(options?.locale?.code, {
    dateStyle: "full",
    timeZone: options?.timeZone,
  }).format(date)
  if (modifiers.today) label = `Today, ${label}`
  if (modifiers.selected) label = `${label}, selected`
  return label
}

/** Pass `ref` and `initialFocus` to the dialog or popover so keyboard focus starts on a day. */
export function useCalendarFocus() {
  const ref = useRef<HTMLDivElement>(null)

  function initialFocus() {
    return ref.current?.querySelector<HTMLElement>('[role="grid"] button[tabindex="0"]') ?? null
  }

  return { ref, initialFocus }
}

export type CalendarProps = DayPickerProps & {
  /** Expands the grid to fill its container, useful in a phone sheet. */
  fluid?: boolean
}

/**
 * Pick a single date, several dates or a range with `mode`. Weeks start on Monday unless you set
 * `weekStartsOn`.
 */
export function Calendar({ className, classNames, labels, fluid, ...props }: CalendarProps) {
  return (
    <DayPicker
      weekStartsOn={1}
      showOutsideDays
      // Six rows prevent height changes between months.
      fixedWeeks
      navLayout="around"
      className={cn("select-none", fluid ? "w-full" : "w-fit", className)}
      components={{ Chevron, DayButton }}
      labels={{ labelDayButton, ...labels }}
      classNames={{
        months: "flex items-start gap-6 max-sm:flex-col max-sm:gap-4",
        // Reserve both arrow columns to keep the caption centred when only one arrow appears.
        month: cn("grid grid-cols-[1.75rem_1fr_1.75rem] items-center gap-y-3", fluid && "w-full"),
        button_previous: cn(navButton, "col-start-1"),
        button_next: cn(navButton, "col-start-3"),
        month_caption: "col-start-2 row-start-1 flex justify-center font-medium text-sm",
        // Vertical spacing keeps adjacent days in a range connected.
        month_grid: cn(
          "col-span-3 row-start-2 border-separate border-spacing-y-1",
          fluid && "w-full table-fixed",
        ),
        weekdays: "",
        weekday: cn("pb-2 font-normal text-2xs text-ink-muted", !fluid && "w-8"),
        week: "",
        day: "p-0 text-center first:rounded-l-md last:rounded-r-md",
        range_start: "rounded-l-md bg-fill",
        range_middle: "bg-fill",
        range_end: "rounded-r-md bg-fill",
        // `DayButton` resolves overlapping states such as `selected` and `range_middle`.
        selected: "",
        today: "",
        outside: "",
        disabled: "",
        day_button: fluid ? "h-10 w-full" : "",
        ...classNames,
      }}
      {...props}
    />
  )
}

/** The `from` and `to` dates in range mode. */
export type { DateRange as CalendarRange } from "react-day-picker"
