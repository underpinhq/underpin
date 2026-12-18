import type { ComponentProps } from "react"
import { variants, type VariantProps } from "../../lib/variants"
import { CopyButton } from "./copy-button"

const codeBlockVariants = variants({
  base: "rounded-lg border bg-fill-subtle p-4 font-mono text-xs text-ink-secondary",

  variants: {
    /** Wraps even long URLs inside narrow grids and flex layouts. */
    wrap: {
      true: "whitespace-pre-wrap wrap-anywhere",
      false:
        "overflow-x-auto [scrollbar-color:var(--color-edge-strong)_transparent] [scrollbar-width:thin]",
    },
    copyable: {
      true: "pe-12",
    },
  },

  defaultVariants: {
    wrap: false,
  },
})

interface CodeBlockProps
  extends ComponentProps<"pre">, Omit<VariantProps<typeof codeBlockVariants>, "copyable"> {
  /** Shows a copy button in the top corner that copies this text. */
  copyValue?: string
}

/**
 * Displays preformatted code. Long lines scroll horizontally by default and support keyboard
 * scrolling.
 */
export function CodeBlock({ wrap, copyValue, className, ...props }: CodeBlockProps) {
  const block = (
    <pre
      tabIndex={wrap ? undefined : 0}
      className={codeBlockVariants({ wrap, copyable: copyValue !== undefined, className })}
      {...props}
    />
  )

  if (copyValue === undefined) return block

  return (
    <div className="relative min-w-0">
      {block}
      <CopyButton value={copyValue} className="absolute end-2 top-2" />
    </div>
  )
}
