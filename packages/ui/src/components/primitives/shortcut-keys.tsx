"use client"

import type { ComponentProps } from "react"
import { toHotkey } from "../../lib/shortcuts"
import { cn } from "../../lib/variants"
import { Kbd } from "./kbd"

interface ShortcutKeysProps extends Pick<ComponentProps<typeof Kbd>, "variant"> {
  keys: string
  className?: string
}

/** Displays a registered shortcut. In an open menu, pressing the shortcut selects its row. */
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
