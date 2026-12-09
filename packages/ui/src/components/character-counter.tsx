"use client"

import { type ComponentProps, useEffect, useRef, useState } from "react"
import { type CharacterCountTone, getCharacterCountTone } from "../lib/character-count"
import { cn } from "../lib/variants"

/** The figures a counter's words place, each formatted already. */
export interface CharacterCounterFigures {
  count: string
  limit: string
}

/**
 * The counter's words, each a prop so a product can translate them. Each is a function of its
 * figures, so a language can put them in its own order and pick its own plural.
 */
export interface CharacterCounterLabels {
  /** What the field's description reads, such as "39 of 60 characters". */
  count: (figures: CharacterCounterFigures) => string
  /** What is announced near the limit, such as "6 characters left". */
  left: (left: number, formatted: string) => string
  /** What is announced past the limit, such as "4 characters over the limit". */
  over: (over: number, formatted: string) => string
}

export interface CharacterCounterProps extends Omit<ComponentProps<"span">, "children" | "id"> {
  /**
   * The id the field's `aria-describedby` names, so a screen reader reads the count with the
   * field. Inside `@underpin/ui/form`, `Field` sets it.
   */
  id: string
  /** The field's text. */
  value: string
  /** How many characters the field should hold. Past it, the counter turns to the danger tone. */
  limit: number
  /** The count at which the counter turns to the warning tone. Defaults to 90% of the limit. */
  warningAt?: number
  /** Formats each figure in the reader's locale. */
  format?: (value: number) => string
  /** The counter's words, English by default. */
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

/** How long typing has to pause before the count it reached is announced, in milliseconds. */
const COUNTER_ANNOUNCE_DELAY = 1000

/**
 * What the live region says: the room left the moment the count crosses into the warning or
 * the danger tone, then the count the typing settles on, once it pauses. Nothing below the
 * warning count, and nothing when the field first renders, so a screen reader hears no count
 * per key.
 */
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

/**
 * How full a field is, "39 / 60", for an `Input` or a `Textarea` with a length to keep to: a
 * meta title, a description. It counts UTF-16 units, as `maxLength` and a schema's `.max()` do,
 * so the counter and the validation agree. It turns to the warning tone near the limit and to
 * the danger tone past it, and never stops the typing, so a reader can paste and then trim.
 * Point the field's `aria-describedby` at `id`. A polite live region announces the room left as
 * the count nears the limit and once the typing pauses there.
 */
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
      // The description beside it is 20px a line, so the counter takes the same line height and
      // both sit on one baseline.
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

      {/* Mounted from the start, so a screen reader is listening by the time it speaks. */}
      <output className="sr-only">{announcement}</output>
    </span>
  )
}
