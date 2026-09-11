import type { ComponentProps } from "react"
import { variants, cn, type VariantProps } from "../lib/variants"

const kbdVariants = variants({
  // `font-system`: a key cap is the one place the platform's font beats the brand's, since the
  // modifier glyphs (⇧ ⌘ ⌥ ⌃) are drawn to match its letterforms and Inter's are not.
  // A cap is as wide as the widest single key it has to hold (`W`, measured), so a column of
  // them is a column, not a ragged edge — `tabular-nums` evens out digits, nothing evens out
  // letters. Anything longer than that grows past it.
  base: "inline-flex min-w-[2em] justify-center gap-[0.1em] -my-0.5 px-[0.4em] py-[0.088em] whitespace-nowrap tabular-nums rounded-sm border font-system text-xs/tight font-medium text-muted-foreground",

  variants: {
    variant: {
      soft: "border-transparent bg-accent",
      secondary: "bg-background",
    },
  },

  defaultVariants: {
    variant: "secondary",
  },
})

type KbdProps = ComponentProps<"kbd"> &
  VariantProps<typeof kbdVariants> & {
    meta?: boolean
    shift?: boolean
    alt?: boolean
    ctrl?: boolean
  }

export function Kbd({ children, className, variant, meta, shift, alt, ctrl, ...props }: KbdProps) {
  return (
    <kbd className={cn(kbdVariants({ variant, className }))} {...props}>
      {shift && <span>⇧</span>}
      {meta && <span>⌘</span>}
      {alt && <span>⌥</span>}
      {ctrl && <span>⌃</span>}
      {/* `contents`, so a caller passing its own parts (see `ShortcutKeys`) gets them spaced by
          the gap above rather than run together inside one box */}
      {children && <span className="contents">{children}</span>}
    </kbd>
  )
}
