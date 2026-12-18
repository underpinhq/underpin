"use client"

import type { ComponentProps } from "react"
import { CalendarIcon } from "../../lib/icons"
import { cn, type VariantProps } from "../../lib/variants"
import type { DatePickerProps } from "../composites/date-picker"
import { inputVariants } from "./input"

export type DatePickerTriggerProps = Omit<ComponentProps<"button">, "value" | "children"> &
  Pick<VariantProps<typeof inputVariants>, "size"> &
  Pick<DatePickerProps, "value" | "placeholder" | "formatDay">

/** Displays the selected date while the calendar loads or stays closed. */
export function DatePickerTrigger({
  value,
  placeholder = "Pick a date",
  formatDay,
  size,
  className,
  "aria-label": ariaLabel,
  ...props
}: DatePickerTriggerProps) {
  const text = value ? formatDay(value) : placeholder

  return (
    <button
      type="button"
      className={inputVariants({
        interactive: true,
        size,
        className: cn(
          "flex items-center text-start tabular-nums",
          // Match Input’s absolutely positioned prefix, including the 1px border.
          size === "sm" ? "gap-1.75" : "gap-2.25",
          "data-popup-open:border-edge-solid data-popup-open:bg-fill-subtle",
          className,
        ),
      })}
      // Keep the visible date in the accessible name when a label overrides it.
      aria-label={ariaLabel && `${ariaLabel}, ${text}`}
      {...props}
    >
      <CalendarIcon className="-ms-px size-3.5 shrink-0 text-ink-muted" />
      <span className={cn("truncate", !value && "text-ink-muted")}>{text}</span>
    </button>
  )
}
