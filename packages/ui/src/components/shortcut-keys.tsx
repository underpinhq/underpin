"use client"

import { formatKeys, formatSpokenKeys, useIsMac } from "../lib/shortcuts"
import { cn } from "../lib/variants"
import { Kbd } from "./kbd"

interface ShortcutKeysProps {
  keys: string
  className?: string
}

/**
 * The badge for one key string, a box per part, in the font the platform draws modifiers in.
 * A screen reader hears the keys spelled out ("Command K") instead of the glyphs.
 */
export function ShortcutKeys({ keys, className }: ShortcutKeysProps) {
  const mac = useIsMac()
  const parts = formatKeys(keys, mac)
  // Glyphs read as one cluster on `Kbd`'s own hairline gap ("⇧X"); a modifier spelled out in
  // words, which is every modifier off a Mac, runs into its key at that gap and needs air.
  const spelled = parts.some(part => part.length > 1)

  return (
    <Kbd className={cn("shrink-0", spelled && "gap-[0.35em]", className)}>
      <span className="sr-only">{formatSpokenKeys(keys, mac)}</span>
      {parts.map(part => (
        <span key={part} aria-hidden>
          {part}
        </span>
      ))}
    </Kbd>
  )
}
