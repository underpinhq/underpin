import type { ComponentProps } from "react"
import type { Tone } from "../lib/tone"
import { cn, variants, type VariantProps } from "../lib/variants"

const pingVariants = variants({
  base: "relative flex shrink-0 rounded-full",

  variants: {
    tone: {
      success: "text-success",
      warning: "text-warning",
      danger: "text-danger",
      neutral: "text-ink-muted",
      brand: "text-brand",
    } satisfies Record<Tone | "brand", string>,
    size: {
      sm: "size-1.5",
      md: "size-2",
      lg: "size-2.5",
    },
    animate: {
      true: "",
    },
    /** Adds a surface-coloured outline for use over images. */
    outline: {
      true: "outline-2 outline-surface",
    },
  },

  compoundVariants: [
    { animate: true, size: "sm", class: "size-3" },
    { animate: true, size: "md", class: "size-4" },
    { animate: true, size: "lg", class: "size-5" },
  ],

  defaultVariants: {
    tone: "neutral",
    size: "md",
  },
})

type PingProps = ComponentProps<"span"> &
  VariantProps<typeof pingVariants> & {
    /** Give a standalone dot an accessible name. Omit when nearby text describes the status. */
    label?: string
  }

/**
 * Marks a status with a coloured dot. For live activity, `animate` reserves twice the dot's
 * diameter for the translucent ring. The expanding pulse extends beyond the ring.
 */
export function Ping({
  className,
  tone,
  size,
  outline,
  animate = false,
  label,
  ...props
}: PingProps) {
  const named = label ? ({ role: "img", "aria-label": label } as const) : { "aria-hidden": true }

  return (
    <span
      className={pingVariants({ tone, size, animate, outline, className })}
      {...named}
      {...props}
    >
      {animate && (
        <>
          <span className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-current opacity-30 blur-[1px] [animation-duration:2s] motion-reduce:animate-none" />
          <span className="pointer-events-none absolute inset-0 animate-pulse rounded-full bg-current opacity-30 motion-reduce:animate-none" />
        </>
      )}
      <span className={cn("absolute rounded-full bg-current", animate ? "inset-1/4" : "inset-0")} />
    </span>
  )
}
