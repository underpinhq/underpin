import type { ComponentProps } from "react"
import { variants, type VariantProps } from "../../lib/variants"

const codeBlockVariants = variants({
  base: "rounded-lg bg-fill-subtle p-4 font-mono text-xs text-ink-secondary",

  variants: {
    /** Wraps even long URLs inside narrow grids and flex layouts. */
    wrap: {
      true: "whitespace-pre-wrap wrap-anywhere",
      false: "overflow-x-auto",
    },
  },

  defaultVariants: {
    wrap: false,
  },
})

interface CodeBlockProps extends ComponentProps<"pre">, VariantProps<typeof codeBlockVariants> {}

/**
 * Displays preformatted code. Long lines scroll horizontally by default and support keyboard
 * scrolling.
 */
export function CodeBlock({ wrap, className, ...props }: CodeBlockProps) {
  return (
    <pre
      tabIndex={wrap ? undefined : 0}
      className={codeBlockVariants({ wrap, className })}
      {...props}
    />
  )
}
