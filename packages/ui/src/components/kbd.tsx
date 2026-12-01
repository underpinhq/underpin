"use client"

import type { ComponentProps } from "react"
import { formatKeys, formatSpokenKeys, useIsMac } from "../lib/shortcuts"
import { cn, variants, type VariantProps } from "../lib/variants"

const kbdVariants = variants({
  // `font-system`: a key cap is the one place the platform's font beats the brand's, since the
  // modifier glyphs (⇧ ⌘ ⌥ ⌃) are drawn to match its letterforms and Inter's are not.
  // A single-key cap is square: its minimum width is its height (the 1.25em line plus
  // 0.088em above and below), and the 0.22em side padding is what still fits `W`, the widest
  // letter, inside it (measured), so a column of letter caps lines up. A chord grows wider.
  base: "inline-flex min-w-[1.426em] justify-center gap-[0.1em] -my-0.5 px-[0.22em] py-[0.088em] whitespace-nowrap tabular-nums rounded-sm font-system text-xs/tight text-ink-muted",

  variants: {
    variant: {
      soft: "bg-fill-subtle",
      // The letters alone, for the end of a menu row, where a column of caps would outweigh the
      // labels it annotates. The square minimum width still lines the letters up.
      plain: "",
      // An outline only, with no fill: a cap sits beside a label in a tooltip, a field or help
      // text, where a filled box would outweigh the words around it.
      // Its border adds 2px to the height, so the width takes the same to keep a letter cap square.
      outline: "min-w-[calc(1.426em+2px)] border",
    },
  },

  defaultVariants: {
    variant: "outline",
  },
})

type KbdProps = ComponentProps<"kbd"> &
  VariantProps<typeof kbdVariants> & {
    /**
     * The keys of a shortcut, as names: `["mod", "s"]`, or the same as one string, `"mod+s"`.
     * `mod` is ⌘ on a Mac and Ctrl elsewhere, as the hotkey matches it, the `meta` key is ⌘ or
     * the Windows key, and `ctrl`, `alt` and `shift` draw their own key. `enter`, `esc`, `space`
     * and the arrows (`up`, `down`, `left`, `right`) draw their glyph or name, and any other key
     * its letter. A screen reader hears the keys spelled out ("Command S", "Control S") instead
     * of the glyphs. The platform is read in the browser, so the server draws the keys as off a
     * Mac. With `keys` set, the cap draws them alone: the modifier props and `children` are
     * ignored.
     */
    keys?: string | readonly string[]
    /**
     * Draws ⌘ before `children`, on every platform. For a shortcut that follows the platform,
     * name the keys in `keys` instead, where `mod` and the `meta` key are spelled per platform.
     */
    meta?: boolean
    /** Draws ⇧ before `children`. */
    shift?: boolean
    /** Draws ⌥ before `children`. */
    alt?: boolean
    /** Draws ⌃ before `children`. */
    ctrl?: boolean
  }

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
  // Glyphs read as one cluster on the hairline gap ("⇧X"); a modifier spelled out in words,
  // which is every modifier off a Mac, runs into its key at that gap and needs air.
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
            // By position: `mod+meta` draws ⌘ twice on a Mac.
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
          {/* `contents`, so parts a caller passes get spaced by the gap above rather than run
              together inside one box. */}
          {children && <span className="contents">{children}</span>}
        </>
      )}
    </kbd>
  )
}
