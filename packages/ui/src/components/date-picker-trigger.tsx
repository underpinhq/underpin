"use client"

import { dayToDate } from "../lib/day"
import { CalendarIcon } from "../lib/icons"
import { cn } from "../lib/variants"
import { Button, type ButtonProps } from "./button"
import type { DatePickerProps } from "./date-picker"

const TRIGGER_DATE = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
})

export type DatePickerTriggerProps = Omit<ButtonProps, "value" | "children"> &
  Pick<DatePickerProps, "value" | "placeholder">

/**
 * The date picker's trigger, kept apart from the calendar so a form can show it while the
 * picker itself still loads.
 */
export function DatePickerTrigger({
  value,
  placeholder = "Pick a date",
  className,
  ...props
}: DatePickerTriggerProps) {
  const selected = dayToDate(value)

  return (
    <Button
      variant="secondary"
      prefix={<CalendarIcon />}
      className={cn("w-full justify-start tabular-nums", !selected && "font-normal", className)}
      {...props}
    >
      {selected ? (
        TRIGGER_DATE.format(selected)
      ) : (
        <span className="text-ink-muted">{placeholder}</span>
      )}
    </Button>
  )
}
