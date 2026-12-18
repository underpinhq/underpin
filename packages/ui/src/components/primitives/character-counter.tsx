"use client"

import { type ComponentProps, useEffect, useRef, useState } from "react"
import { type CharacterCountTone, getCharacterCountTone } from "../../lib/character-count"
import { cn } from "../../lib/variants"

export interface CharacterCounterFigures {
  count: string
  limit: string
}

/** Use the raw counts for plural forms and the formatted figures for display. */
export interface CharacterCounterLabels {
  /** Field description, such as “39 of 60 characters”. */
  count: (figures: CharacterCounterFigures) => string
  /** Announcement near the limit. */
  left: (left: number, formatted: string) => string
  /** Announcement over the limit. */
  over: (over: number, formatted: string) => string
}

export interface CharacterCounterProps extends Omit<ComponentProps<"span">, "children" | "id"> {
  /** Reference this ID in the field’s `aria-describedby`. `Field` sets it automatically. */
  id: string
  value: string
  /** The counter switches to the danger tone past this limit. */
  limit: number
  /** Warns at 90% of `limit` by default. */
  warningAt?: number
  /** Formats each number for display. */
  format?: (value: number) => string
  /** Overrides the English labels. */
  labels?: Partial<CharacterCounterLabels>
}

const CHARACTER_COUNTER_LABELS: CharacterCounterLabels = {
  count: ({ count, limit }) => `${count} of ${limit} characters`,
  left: (left, formatted) => `${formatted} ${left === 1 ? "character" : "characters"} left`,
  over: (over, formatted) =>
    `${formatted} ${over === 1 ? "character" : "characters"} over the limit`,
}

const TONE_CLASSES: Record<CharacterCountTone, string> = {
  neutral: "text-ink-muted",
  warning: "text-warning-ink",
  danger: "text-danger-ink",
}

const COUNTER_ANNOUNCE_DELAY = 1000

// Announce threshold crossings immediately, then wait for a pause in typing.
function useAnnouncement(tone: CharacterCountTone, message: string) {
  const [announcement, setAnnouncement] = useState("")
  const last = useRef({ tone, message })

  useEffect(() => {
    const previous = last.current
    if (previous.message === message) return
    last.current = { tone, message }

    if (tone !== previous.tone) {
      setAnnouncement(message)
      return
    }
    if (tone === "neutral") return

    const timer = setTimeout(() => setAnnouncement(message), COUNTER_ANNOUNCE_DELAY)
    return () => clearTimeout(timer)
  }, [tone, message])

  return announcement
}

/** Counts UTF-16 units like `maxLength` while allowing users to type past the limit. */
export function CharacterCounter({
  id,
  value,
  limit,
  warningAt,
  format = String,
  labels: labelsProp,
  className,
  ...props
}: CharacterCounterProps) {
  const labels = { ...CHARACTER_COUNTER_LABELS, ...labelsProp }
  const count = value.length
  const tone = getCharacterCountTone(count, limit, warningAt)
  const left = limit - count
  const message =
    tone === "warning"
      ? labels.left(left, format(left))
      : tone === "danger"
        ? labels.over(-left, format(-left))
        : ""
  const announcement = useAnnouncement(tone, message)

  return (
    <span
      data-tone={tone}
      // Align the count with the field description’s 20px line height.
      className={cn("shrink-0 text-xs/5 tabular-nums", TONE_CLASSES[tone], className)}
      {...props}
    >
      <span id={id}>
        <span aria-hidden>
          {format(count)} / {format(limit)}
        </span>
        <span className="sr-only">
          {labels.count({ count: format(count), limit: format(limit) })}
        </span>
      </span>

      {/* Mount the live region before its first announcement. */}
      <output className="sr-only">{announcement}</output>
    </span>
  )
}
