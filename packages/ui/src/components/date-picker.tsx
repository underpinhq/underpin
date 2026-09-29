"use client"

import { useState } from "react"
import { dateToDay, dayToDate } from "../lib/day"
import { CalendarIcon } from "../lib/icons"
import { cn } from "../lib/variants"
import { Button } from "./button"
import { Calendar, useCalendarFocus } from "./calendar"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"

const TRIGGER_DATE = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
})

export interface DatePickerProps {
  /** The selected day as "YYYY-MM-DD", or empty for none. */
  value?: string

  onChange: (value: string) => void

  /** Earliest and latest selectable day, both "YYYY-MM-DD" and both inclusive. */
  min?: string
  max?: string

  /** Shown on the trigger while nothing is selected. */
  placeholder?: string

  id?: string
  disabled?: boolean
  className?: string

  /** Labels the trigger for screen readers, for a field with no visible `<label>`. */
  "aria-label"?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  "aria-required"?: boolean
  onBlur?: () => void
}

/**
 * A single date, picked from a calendar in a popover. Replaces `<input type="date">`, whose
 * widget every browser draws its own way and none of them on brand.
 */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  placeholder = "Pick a date",
  id,
  disabled,
  className,
  ...props
}: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const { ref: calendarRef, initialFocus } = useCalendarFocus()
  const selected = dayToDate(value)
  const before = dayToDate(min)
  const after = dayToDate(max)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            variant="secondary"
            disabled={disabled}
            prefix={<CalendarIcon />}
            className={cn(
              "w-full justify-start tabular-nums",
              !selected && "font-normal",
              className,
            )}
            {...props}
          />
        }
      >
        {selected ? (
          TRIGGER_DATE.format(selected)
        ) : (
          <span className="text-muted-foreground">{placeholder}</span>
        )}
      </PopoverTrigger>

      <PopoverContent
        ref={calendarRef}
        align="start"
        initialFocus={initialFocus}
        className="w-auto min-w-0 p-4"
      >
        <Calendar
          mode="single"
          required
          // Not the DOM attribute: it seeds react-day-picker's own focused day, which its arrow
          // keys move from. `initialFocus` on the popup puts the browser's focus on that same
          // day — Base UI would otherwise take it to the back arrow and the two would disagree.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          // react-day-picker opens on today unless told otherwise; it does not read `selected`.
          defaultMonth={selected}
          selected={selected}
          startMonth={before}
          endMonth={after}
          disabled={[...(before ? [{ before }] : []), ...(after ? [{ after }] : [])]}
          onSelect={date => {
            onChange(dateToDay(date))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
