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
 * A `Kbd` for a registered shortcut. Its `data-shortcut` lets an open menu pick the row it sits in
 * when the key is pressed. Use `variant="plain"` at the end of a menu row.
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
