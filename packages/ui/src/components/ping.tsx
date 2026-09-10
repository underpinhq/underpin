import type { ComponentProps } from "react"
import type { Tone } from "../lib/tone"
import { variants, cn, type VariantProps } from "../lib/variants"

const pingVariants = variants({
  base: "relative flex shrink-0 rounded-full",

  variants: {
    tone: {
      success: "text-success",
      warning: "text-warning",
      danger: "text-danger",
      neutral: "text-muted-foreground",
    } satisfies Record<Tone, string>,
    size: {
      sm: "size-1.5",
      md: "size-2",
      lg: "size-2.5",
    },
    /**
     * A ring in the surface colour, for a dot laid over an image or another element.
     */
    outline: {
      true: "ring-2 ring-card",
    },
  },

  defaultVariants: {
    tone: "neutral",
    size: "md",
  },
})

type PingProps = ComponentProps<"span"> &
  VariantProps<typeof pingVariants> & {
    /**
     * Glow: a soft, slow pulse around the dot. It overflows the box by half the dot size,
     * so layout stays the size of the dot itself.
     */
    animate?: boolean
  }

/**
 * A status dot: solid fill, optionally glowing, optionally outlined against what it sits on.
 */
export function Ping({ className, tone, size, outline, animate = true, ...props }: PingProps) {
  return (
    <span className={cn(pingVariants({ tone, size, outline, className }))} {...props}>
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
