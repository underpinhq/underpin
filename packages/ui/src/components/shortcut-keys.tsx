"use client"

import type { ComponentProps } from "react"
import { toHotkey } from "../lib/shortcuts"
import { cn } from "../lib/variants"
import { Kbd } from "./kbd"

interface ShortcutKeysProps extends Pick<ComponentProps<typeof Kbd>, "variant"> {
  keys: string
  className?: string
}

/**
 * The badge for one key string: a `Kbd` with `keys`, a box per part, spoken out for a screen
 * reader. At the end of a menu row it takes `variant="plain"`, the letters alone, as
 * `MenuShortcut` draws. The badge names its key in `data-shortcut`, so an open menu picks the row
 * it sits in when it is pressed.
 */
export function ShortcutKeys({ keys, variant, className }: ShortcutKeysProps) {
  return (
    <Kbd
      data-shortcut={toHotkey(keys)}
      keys={keys}
      variant={variant}
      className={cn("shrink-0", className)}
    />
  )
}
