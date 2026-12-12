import type { ComponentProps } from "react"
import type { Tone } from "../lib/tone"
import { variants, type VariantProps } from "../lib/variants"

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
    /** Adds a surface-coloured outline for use over images. */
    outline: {
      true: "outline-2 outline-surface",
    },
  },

  defaultVariants: {
    tone: "neutral",
    size: "md",
  },
})

type PingProps = ComponentProps<"span"> &
  VariantProps<typeof pingVariants> & {
    /** Pulses beyond the dot's bounds without changing its layout size. */
    animate?: boolean

    /** Give a standalone dot an accessible name. Omit when nearby text describes the status. */
    label?: string
  }

/** Marks a status with a coloured dot. Use `animate` for live activity. */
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
    <span className={pingVariants({ tone, size, outline, className })} {...named} {...props}>
      {animate && (
        <>
          <span className="pointer-events-none absolute -inset-1/2 animate-ping rounded-full bg-current opacity-30 blur-[1px] [animation-duration:2s] motion-reduce:animate-none" />
          <span className="pointer-events-none absolute -inset-1/2 animate-pulse rounded-full bg-current opacity-30 motion-reduce:animate-none" />
        </>
      )}
      <span className="absolute inset-0 rounded-full bg-current" />
    </span>
  )
}
