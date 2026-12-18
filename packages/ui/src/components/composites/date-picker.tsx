"use client"

import { useState } from "react"
import { dateToDay, dayToDate } from "../../lib/day"
import { Button } from "../primitives/button"
import { Calendar, useCalendarFocus } from "../primitives/calendar"
import { DatePickerTrigger } from "../primitives/date-picker-trigger"
import { DisabledReason } from "../primitives/disabled-reason"
import { Popover, PopoverContent, PopoverTrigger } from "../primitives/popover"

export interface DatePickerProps {
  /** The selected day as "YYYY-MM-DD", or empty for none. */
  value?: string

  onChange: (value: string) => void

  /** Earliest and latest selectable day, both "YYYY-MM-DD" and both inclusive. */
  min?: string
  max?: string

  placeholder?: string

  /** Formats the selected YYYY-MM-DD value for the trigger. */
  formatDay: (day: string) => string

  /** Allows a second click on the selected day or the Clear button to remove the date. */
  clearable?: boolean

  id?: string
  disabled?: boolean
  /** Keeps the trigger focusable so it can announce why the picker is disabled. */
  disabledReason?: string
  className?: string

  /** Provide a name when the field has no visible label. */
  "aria-label"?: string
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  "aria-required"?: boolean
  onBlur?: () => void
}

/** Selects one date from a calendar in a popover. */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  placeholder,
  formatDay,
  clearable = false,
  id,
  disabled,
  disabledReason,
  className,
  ...props
}: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const { ref: calendarRef, initialFocus } = useCalendarFocus()
  const selected = dayToDate(value)
  const before = dayToDate(min)
  const after = dayToDate(max)

  function pick(date: Date | undefined) {
    onChange(date ? dateToDay(date) : "")
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={next => setOpen(next && !disabledReason)}>
      <DisabledReason reason={disabledReason}>
        <PopoverTrigger
          id={id}
          {...props}
          render={
            <DatePickerTrigger
              value={value}
              placeholder={placeholder}
              formatDay={formatDay}
              disabled={disabled}
              className={className}
            />
          }
        />
      </DisabledReason>

      <PopoverContent
        ref={calendarRef}
        align="start"
        initialFocus={initialFocus}
        aria-label="Choose a date"
        className="w-auto min-w-0 p-4"
      >
        <Calendar
          mode="single"
          required={!clearable}
          // Keep the calendar's arrow-key focus in sync with the popover's initial focus.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          // react-day-picker ignores `selected` when choosing its initial month.
          defaultMonth={selected}
          selected={selected}
          startMonth={before}
          endMonth={after}
          disabled={[...(before ? [{ before }] : []), ...(after ? [{ after }] : [])]}
          onSelect={pick}
        />

        {clearable && selected && (
          <div className="mt-3 flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => pick(undefined)}>
              Clear
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
