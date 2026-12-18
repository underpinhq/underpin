import { useRender } from "@base-ui/react/use-render"
import type { ComponentProps } from "react"
import { cn, variants, type VariantProps } from "../../lib/variants"
import { SectionHeader } from "./section-header"

/** Shared surface styles for cards, lists and stat strips. */
export const cardSurfaceClasses = "overflow-clip rounded-lg border bg-surface shadow-resting"

/** Set `data-press-target` on the main link so other controls can act without moving the card. */
export const cardPressClasses =
  // Keep the original top edge clickable while the pressed card moves down.
  "transition-[box-shadow,translate] duration-150 ease-out-expo has-[[data-press-target]:active]:translate-y-px has-[[data-press-target]:active]:duration-75 has-[[data-press-target]:active]:overflow-visible has-[[data-press-target]:active]:[&_[data-press-target]]:after:-top-0.5"

const cardClasses = cn(
  cardSurfaceClasses,
  "[--card-inset:--spacing(4)] md:[--card-inset:--spacing(5)]",
  "relative flex flex-col transition-[box-shadow,translate] duration-150 ease-out-expo hover:[&[href]]:z-10 hover:[&[href]]:shadow-raised active:[&[href]]:translate-y-px active:[&[href]]:duration-75",
)

const cardPanelVariants = variants({
  base: "border-t first:border-t-0",

  variants: {
    size: {
      none: "",
      md: "p-(--card-inset)",
      lg: "p-6 md:p-8",
    },
  },

  defaultVariants: {
    size: "md",
  },
})

const cardHeaderVariants = variants({
  base: "border-t first:border-t-0",

  variants: {
    size: {
      card: "p-(--card-inset)",
      // Keep headers the same height with or without a small control.
      panel: "min-h-13 px-(--card-inset) py-3.5",
    },
  },

  defaultVariants: {
    size: "card",
  },
})

export type CardHeaderProps = Omit<ComponentProps<typeof SectionHeader>, "size"> &
  VariantProps<typeof cardHeaderVariants>

/**
 * Place directly inside `Card` to avoid double padding. Use `size="panel"` for a compact heading.
 */
function CardHeader({ size = "card", className, ...props }: CardHeaderProps) {
  return (
    <SectionHeader size={size} className={cardHeaderVariants({ size, className })} {...props} />
  )
}

export type CardProps = useRender.ComponentProps<"div">

/** Groups related content with an optional heading and footer for actions. */
function Card({ render, className, ...props }: CardProps) {
  return useRender({
    render,
    defaultTagName: "div",
    props: { className: cn(cardClasses, className), ...props },
  })
}

/**
 * Place secondary actions before the primary action. Give longer text `min-w-0 flex-1` so it
 * wraps beside the buttons.
 */
function CardFooter({ className, render, ...props }: useRender.ComponentProps<"div">) {
  return useRender({
    render,
    defaultTagName: "div",
    props: {
      className: cn(
        "flex flex-wrap items-center justify-end gap-2 border-t bg-canvas px-(--card-inset) py-4",
        "text-control",
        className,
      ),
      ...props,
    },
  })
}

export type CardPanelProps = useRender.ComponentProps<"div"> &
  VariantProps<typeof cardPanelVariants>

/** Use `size="none"` when the content supplies its own padding. */
function CardPanel({ className, render, size, ...props }: CardPanelProps) {
  return useRender({
    render,
    defaultTagName: "div",
    props: {
      className: cardPanelVariants({ size, className }),
      ...props,
    },
  })
}

export { Card, CardFooter, CardHeader, CardPanel }
