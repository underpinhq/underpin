import { mergeProps } from "@base-ui/react"
import { useRender } from "@base-ui/react/use-render"
import type { ReactNode } from "react"
import { slot } from "../lib/slot"
import { cn, variants, type VariantProps } from "../lib/variants"
import { Ping } from "./ping"

/**
 * Three independent axes, as most design systems split a badge: `tone` is what it means (the
 * `Tone` vocabulary plus the brand), `variant` how loud it is, `size` how big. Soft is a tinted
 * fill alone, outline adds an edge in the tone, solid fills with the tone itself for a count or
 * a "New". A badge rendered as a link or a button answers the pointer.
 */
const badgeVariants = variants({
  // A transparent border reserves the same 1px as an outline, so all three variants
  // measure 18, 20 and 24px. Counts take tabular figures.
  base: "inline-flex items-center rounded-sm border border-transparent font-display font-medium whitespace-nowrap tabular-nums",

  variants: {
    tone: {
      neutral: "",
      brand: "",
      success: "",
      warning: "",
      danger: "",
    },
    variant: {
      soft: "",
      outline: "",
      solid: "",
    },
    size: {
      sm: "gap-0.75 px-1.25 py-px text-2xs",
      md: "gap-0.75 px-1.5 py-px text-xs",
      lg: "gap-1 rounded-md px-2 py-0.5 text-copy",
    },
  },

  compoundVariants: [
    // A soft or outline neutral badge takes the text colour around it.
    { tone: "neutral", variant: "soft", class: "bg-fill hover:[&[href],&[type]]:bg-fill-strong" },
    {
      tone: "neutral",
      variant: "outline",
      class: "border-edge bg-canvas hover:[&[href],&[type]]:bg-fill-subtle",
    },
    {
      tone: "neutral",
      variant: "solid",
      class: "bg-ink text-ink-inverse hover:[&[href],&[type]]:opacity-90",
    },
    // An outline edge is the tone's ink at 20%, so the edge and the label draw one colour.
    {
      tone: "brand",
      variant: "soft",
      class: "bg-brand-subtle text-brand-ink hover:[&[href],&[type]]:opacity-75",
    },
    {
      tone: "brand",
      variant: "outline",
      class:
        "border border-brand-edge bg-brand-subtle text-brand-ink hover:[&[href],&[type]]:opacity-75",
    },
    {
      tone: "brand",
      variant: "solid",
      class: "bg-brand text-brand-on hover:[&[href],&[type]]:opacity-90",
    },
    {
      tone: "success",
      variant: "soft",
      class: "bg-success-subtle text-success-ink hover:[&[href],&[type]]:opacity-75",
    },
    {
      tone: "success",
      variant: "outline",
      class:
        "border border-success-edge bg-success-subtle text-success-ink hover:[&[href],&[type]]:opacity-75",
    },
    {
      tone: "success",
      variant: "solid",
      class: "bg-success text-success-on hover:[&[href],&[type]]:opacity-90",
    },
    {
      tone: "warning",
      variant: "soft",
      class: "bg-warning-subtle text-warning-ink hover:[&[href],&[type]]:opacity-75",
    },
    {
      tone: "warning",
      variant: "outline",
      class:
        "border border-warning-edge bg-warning-subtle text-warning-ink hover:[&[href],&[type]]:opacity-75",
    },
    {
      tone: "warning",
      variant: "solid",
      class: "bg-warning text-warning-on hover:[&[href],&[type]]:opacity-90",
    },
    {
      tone: "danger",
      variant: "soft",
      class: "bg-danger-subtle text-danger-ink hover:[&[href],&[type]]:opacity-75",
    },
    {
      tone: "danger",
      variant: "outline",
      class:
        "border border-danger-edge bg-danger-subtle text-danger-ink hover:[&[href],&[type]]:opacity-75",
    },
    {
      tone: "danger",
      variant: "solid",
      class: "bg-danger text-danger-on hover:[&[href],&[type]]:opacity-90",
    },
  ],

  defaultVariants: {
    tone: "neutral",
    variant: "soft",
    size: "md",
  },
})

// Move only the outer edge of each icon 2px into the padding to allow for the
// empty space in its view box. A prefix and suffix can appear together.
const iconSizes = { sm: "size-3", md: "size-3.5", lg: "size-4" }

type BadgeLead =
  | {
      /** The slot to be rendered before the label. */
      prefix?: ReactNode
      dot?: false
      pulse?: never
    }
  | {
      prefix?: never

      /**
       * Leads with a 6px status dot in the badge's tone, at every size: an outline badge with a
       * dot reads as a record's status (Published, Scheduled, Draft). On a solid badge the dot
       * takes the label's colour. The dot takes the place of `prefix`, so the two never mix.
       */
      dot: true

      /** Adds `Ping`'s glow to the dot, for a status that is live right now. */
      pulse?: boolean
    }

type BadgeProps = Omit<useRender.ComponentProps<"span">, "prefix"> &
  VariantProps<typeof badgeVariants> &
  BadgeLead & {
    /** The slot to be rendered after the label. */
    suffix?: ReactNode
  }

function Badge({
  children,
  className,
  render,
  tone,
  variant,
  size = "md",
  prefix,
  suffix,
  dot,
  pulse,
  ...rest
}: BadgeProps) {
  const iconSize = iconSizes[size]
  const lead = dot ? (
    // Reserve the glow even when it is off. The dot needs a 4px gap at every size,
    // including alongside a suffix that keeps the smaller icon gap.
    <span className={cn("grid size-3 shrink-0 place-items-center", size !== "lg" && "me-px")}>
      <Ping
        tone={tone ?? "neutral"}
        size="sm"
        animate={pulse}
        className={variant === "solid" ? "text-current" : undefined}
      />
    </span>
  ) : (
    slot(prefix, { className: cn("-ms-0.5 shrink-0", iconSize) })
  )

  const props = mergeProps<"span">(
    {
      className: badgeVariants({ tone, variant, size, className }),
      children: (
        <>
          {lead}
          {children}
          {slot(suffix, { className: cn("-me-0.5 shrink-0", iconSize) })}
        </>
      ),
    },
    rest,
  )

  return useRender({ defaultTagName: "span", render, props })
}

export { Badge, badgeVariants }
