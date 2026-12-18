"use client"

import { formatExactAgo, formatZonedStamps } from "../../lib/day"
import { RelativeTime, type RelativeTimeProps } from "./relative-time"

export interface ZonedTimeProps extends Omit<RelativeTimeProps, "tooltip" | "stamps"> {
  /** Adds the site or account time zone to the tooltip. */
  timeZone?: string
}

interface ExactAgoProps extends Pick<ZonedTimeProps, "date"> {}

// Calculate elapsed time when the tooltip opens to keep long-lived pages accurate.
function ExactAgo({ date }: ExactAgoProps) {
  return formatExactAgo(date)
}

/**
 * Shows relative time with an exact breakdown in a tooltip. The tooltip compares UTC, the supplied
 * time zone and local time, omitting duplicate readings.
 */
export function ZonedTime({ date, timeZone, locale, hourCycle, ...props }: ZonedTimeProps) {
  return (
    <RelativeTime
      date={date}
      timeZone={timeZone}
      locale={locale}
      hourCycle={hourCycle}
      tooltip={<ExactAgo date={date} />}
      stamps={formatZonedStamps(date, { timeZone, locale, hourCycle })}
      {...props}
    />
  )
}
