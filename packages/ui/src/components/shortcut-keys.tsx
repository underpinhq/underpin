"use client"

import { formatKeys, useIsMac } from "../lib/shortcuts"
import { cn } from "../lib/variants"
import { Kbd } from "./kbd"

interface ShortcutKeysProps {
  keys: string
  className?: string
}

/** The badge for one key string, a box per part, in the font the platform draws modifiers in. */
export function ShortcutKeys({ keys, className }: ShortcutKeysProps) {
  const parts = formatKeys(keys, useIsMac())
  // Glyphs read as one cluster on `Kbd`'s own hairline gap ("⇧X"); a modifier spelled out in
  // words, which is every modifier off a Mac, runs into its key at that gap and needs air.
  const spelled = parts.some(part => part.length > 1)

  return (
    <Kbd className={cn("shrink-0", spelled && "gap-[0.35em]", className)}>
      {parts.map(part => (
        <span key={part}>{part}</span>
      ))}
    </Kbd>
  )
}
