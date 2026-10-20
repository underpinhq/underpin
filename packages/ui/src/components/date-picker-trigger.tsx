"use client"

import { CalendarIcon } from "../lib/icons"
import { cn } from "../lib/variants"
import { Button, type ButtonProps } from "./button"
import type { DatePickerProps } from "./date-picker"

export type DatePickerTriggerProps = Omit<ButtonProps, "value" | "children"> &
  Pick<DatePickerProps, "value" | "placeholder" | "formatDay">

/**
 * The date picker's trigger, kept apart from the calendar so a form can show it while the
 * picker itself still loads.
 */
export function DatePickerTrigger({
  value,
  placeholder = "Pick a date",
  formatDay,
  className,
  ...props
}: DatePickerTriggerProps) {
  return (
    <Button
      variant="secondary"
      prefix={<CalendarIcon />}
      className={cn("w-full justify-start tabular-nums", !value && "font-normal", className)}
      {...props}
    >
      {value ? formatDay(value) : <span className="text-ink-muted">{placeholder}</span>}
    </Button>
  )
}
