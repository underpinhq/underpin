import { mergeProps } from "@base-ui/react"
import { useRender } from "@base-ui/react/use-render"
import type { ReactNode } from "react"
import { slot } from "../../lib/slot"
import { cn, variants, type VariantProps } from "../../lib/variants"
import { Ping } from "./ping"

const badgeVariants = variants({
  // Reserve the border so switching variants keeps the same height.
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

// Offset icons by 2px to account for empty space in their view boxes.
const iconSizes = { sm: "size-3", md: "size-3.5", lg: "size-4" }

type BadgeLead =
  | {
      prefix?: ReactNode
      dot?: false
      pulse?: never
    }
  | {
      prefix?: never

      /** Replaces `prefix` with a 6px status dot. Only the dot takes the tone unless the badge is solid. */
      dot: true

      /** Reserves 12px for the dot and its pulsing ring. */
      pulse?: boolean
    }

type BadgeProps = Omit<useRender.ComponentProps<"span">, "prefix"> &
  VariantProps<typeof badgeVariants> &
  BadgeLead & {
    suffix?: ReactNode
  }

/** Shows a short category or status. Use `pulse` with `dot` for live updates. */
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
    <Ping
      tone={tone ?? "neutral"}
      size="sm"
      pulse={pulse}
      className={variant === "solid" ? "text-current" : undefined}
    />
  ) : (
    slot(prefix, { className: cn("-ms-0.5 shrink-0", iconSize) })
  )

  // A status reads from its dot, so a soft or outline badge with one keeps a neutral shell.
  const shellTone = dot && variant !== "solid" ? "neutral" : tone

  const props = mergeProps<"span">(
    {
      className: badgeVariants({ tone: shellTone, variant, size, className }),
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
