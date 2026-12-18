"use client"

import type { ComponentProps } from "react"
import { formatKeys, formatSpokenKeys, useIsMac } from "../../lib/shortcuts"
import { cn, variants, type VariantProps } from "../../lib/variants"

const kbdVariants = variants({
  // System fonts match the platform's modifier symbols.
  base: "inline-flex min-w-[1.426em] justify-center gap-[0.1em] -my-0.5 px-[0.22em] py-[0.088em] whitespace-nowrap tabular-nums rounded-sm font-system text-xs/tight text-ink-muted",

  variants: {
    variant: {
      soft: "bg-fill-subtle",
      plain: "",
      outline: "min-w-[calc(1.426em+2px)] border",
    },
  },

  defaultVariants: {
    variant: "outline",
  },
})

type KbdProps = ComponentProps<"kbd"> &
  VariantProps<typeof kbdVariants> & {
    /** Accepts `"mod+s"` or `["mod", "s"]` and overrides individual modifier props and children. */
    keys?: string | readonly string[]
    /** Draws ⌘ on every platform. Use `keys` for a per-platform key. */
    meta?: boolean
    /** Draws ⇧ before `children`. */
    shift?: boolean
    /** Draws ⌥ before `children`. */
    alt?: boolean
    /** Draws ⌃ before `children`. */
    ctrl?: boolean
  }

/** Shows a shortcut. Use `mod` in `keys` for Command on Mac or Ctrl elsewhere. */
export function Kbd({
  children,
  className,
  variant,
  keys,
  meta,
  shift,
  alt,
  ctrl,
  ...props
}: KbdProps) {
  const mac = useIsMac()
  const keyString = typeof keys === "string" ? keys : keys?.join("+")
  const caps =
    keyString === undefined
      ? undefined
      : { parts: formatKeys(keyString, mac), spoken: formatSpokenKeys(keyString, mac) }
  // Spelled-out modifiers need more space than glyphs.
  const spelled = caps?.parts.some(part => part.length > 1)

  return (
    <kbd
      className={kbdVariants({ variant, className: cn(spelled && "gap-[0.35em]", className) })}
      {...props}
    >
      {caps ? (
        <>
          <span className="sr-only">{caps.spoken}</span>
          {caps.parts.map((part, index) => (
            // `mod+meta` draws ⌘ twice on a Mac.
            // oxlint-disable-next-line react/no-array-index-key
            <span key={index} aria-hidden>
              {part}
            </span>
          ))}
        </>
      ) : (
        <>
          {shift && <span>⇧</span>}
          {meta && <span>⌘</span>}
          {alt && <span>⌥</span>}
          {ctrl && <span>⌃</span>}
          {children && <span className="contents">{children}</span>}
        </>
      )}
    </kbd>
  )
}
