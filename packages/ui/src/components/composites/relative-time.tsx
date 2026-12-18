"use client"

import { MINUTE_MS } from "@underpin/utils"
import { type ComponentProps, type ReactNode, useSyncExternalStore } from "react"
import {
  type AgoStyle,
  formatAgo,
  formatMoment,
  type MomentFormatOptions,
  type ZonedStamp,
} from "../../lib/day"
import { assertInstant } from "../../lib/instant"
import { dateFormat } from "../../lib/intl"
import { Badge } from "../primitives/badge"
import { Tooltip } from "../primitives/tooltip"

export type RelativeTimeStamp = ZonedStamp

export interface RelativeTimeProps extends Omit<ComponentProps<"time">, "dateTime"> {
  /** Pass a Date or ISO 8601 timestamp. Date-only strings throw in development. */
  date: Date | string
  /** Defaults to the full date and time in `timeZone`. */
  tooltip?: ReactNode
  /** Shows the same instant in multiple time zones below the tooltip text. */
  stamps?: RelativeTimeStamp[]
  /** Defaults to the browser's time zone. */
  timeZone?: string
  /** Defaults to the browser's locale. */
  locale?: string
  /** Defaults to the locale's hour cycle. */
  hourCycle?: MomentFormatOptions["hourCycle"]
  /** Use `long` (default), `short` or `narrow` for "3 hours ago", "3 hr. ago" or "3h ago". */
  agoStyle?: AgoStyle
  /** Use `date` for a fixed calendar day or `ago` (default) for elapsed time. */
  reading?: "ago" | "date"
}

interface MomentProps extends Pick<
  RelativeTimeProps,
  "date" | "timeZone" | "locale" | "hourCycle"
> {}

interface AgoProps extends MomentProps, Pick<RelativeTimeProps, "agoStyle"> {}

// The browser snapshot stays constant after hydration.
function noSubscribe() {
  return () => {}
}

// Match the server's locale and time zone during hydration.
function CalendarDay({ date, timeZone, locale }: MomentProps) {
  const isBrowser = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )

  return dateFormat(isBrowser ? locale : (locale ?? "en-US"), {
    dateStyle: "medium",
    timeZone: isBrowser ? timeZone : (timeZone ?? "UTC"),
  }).format(new Date(date))
}

function Moment({ date, timeZone, locale, hourCycle }: MomentProps) {
  return formatMoment(date, { timeZone, locale, hourCycle })
}

const clockListeners = new Set<() => void>()
let clockTimer: ReturnType<typeof setTimeout> | undefined
let clockMinute: number | undefined

function getCurrentMinute() {
  return Math.floor(Date.now() / MINUTE_MS)
}

// Align updates with minute boundaries.
function scheduleTick() {
  clockTimer = setTimeout(
    () => {
      clockMinute = getCurrentMinute()
      for (const notify of clockListeners) notify()
      scheduleTick()
    },
    MINUTE_MS - (Date.now() % MINUTE_MS),
  )
}

// Share one timer across all mounted timestamps.
function subscribeClock(listener: () => void) {
  clockListeners.add(listener)
  if (clockTimer === undefined) {
    clockMinute = getCurrentMinute()
    scheduleTick()
  }

  return () => {
    clockListeners.delete(listener)
    if (clockListeners.size || clockTimer === undefined) return
    clearTimeout(clockTimer)
    clockTimer = undefined
    clockMinute = undefined
  }
}

function readClock(): number | undefined {
  return clockMinute ?? getCurrentMinute()
}

// Use "now" within a minute of the clock tick to avoid stale second counts.
function getReadingTime(date: Date | string, minute: number) {
  const instant = new Date(date).getTime()
  const clock = minute * MINUTE_MS
  return new Date(Math.abs(instant - clock) < MINUTE_MS ? instant : clock)
}

function readServerClock(): number | undefined {
  return
}

// Show a fixed timestamp until hydration so a static page never serves stale relative text.
function Ago({ date, timeZone, locale, hourCycle, agoStyle }: AgoProps) {
  const minute = useSyncExternalStore(subscribeClock, readClock, readServerClock)

  if (minute === undefined) {
    return formatMoment(date, {
      locale: locale ?? "en-US",
      timeZone: timeZone ?? "UTC",
      hourCycle,
    })
  }

  return formatAgo(date, { locale, style: agoStyle, now: getReadingTime(date, minute) })
}

/**
 * Shows elapsed time with the exact date and time on hover. Pass children to customise the visible
 * text.
 */
export function RelativeTime({
  date,
  tooltip,
  stamps,
  timeZone,
  locale,
  hourCycle,
  agoStyle,
  reading: shortReading = "ago",
  children,
  ...props
}: RelativeTimeProps) {
  assertInstant(date)
  const time = (
    <time dateTime={new Date(date).toISOString()} {...props}>
      {children ??
        (shortReading === "date" ? (
          <CalendarDay date={date} timeZone={timeZone} locale={locale} />
        ) : (
          <Ago
            date={date}
            timeZone={timeZone}
            locale={locale}
            hourCycle={hourCycle}
            agoStyle={agoStyle}
          />
        ))}
    </time>
  )
  const reading = tooltip ?? (
    <Moment date={date} timeZone={timeZone} locale={locale} hourCycle={hourCycle} />
  )

  if (!stamps?.length) return <Tooltip tooltip={reading}>{time}</Tooltip>

  return (
    <Tooltip
      variant="rich"
      side="right"
      tooltip={
        <>
          <div className="text-ink-muted">{reading}</div>

          <div className="mt-2.5 flex flex-col gap-1.5">
            {stamps.map(stamp => (
              <div key={stamp.label} className="flex items-center gap-2 whitespace-nowrap">
                <Badge size="sm" className="font-mono">
                  {stamp.label}
                </Badge>
                <span>{stamp.date}</span>
                <span className="ml-auto pl-4 font-mono text-ink-muted tabular-nums">
                  {stamp.clock}
                </span>
              </div>
            ))}
          </div>
        </>
      }
      // Make room for a zone, date and time on each line.
      className="max-w-sm"
    >
      {time}
    </Tooltip>
  )
}
