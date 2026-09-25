import { mergeProps } from "@base-ui/react"
import { useRender } from "@base-ui/react/use-render"
import type { ReactNode } from "react"
import { slot } from "../lib/slot"
import { variants, type VariantProps } from "../lib/variants"

const badgeVariants = variants({
  // The edge is a ring outside the box, as on every control. Only the edged variants set it.
  base: "inline-flex items-center rounded-sm font-display font-medium leading-tight whitespace-nowrap",

  variants: {
    variant: {
      secondary: "bg-background shadow-edge hover:[&[href],&[type]]:bg-muted",
      soft: "bg-badge-soft hover:[&[href],&[type]]:bg-border/75",
      // The edge takes the `-foreground` hue, the same one the label is set in, so a badge
      // and a callout of the same tone draw one colour rather than two.
      success:
        "bg-success-subtle shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-success-foreground)_20%,transparent)] text-success-foreground hover:[&[href],&[type]]:opacity-75",
      warning:
        "bg-warning-subtle shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-warning-foreground)_20%,transparent)] text-warning-foreground hover:[&[href],&[type]]:opacity-75",
      danger:
        "bg-danger-subtle shadow-[0_0_0_1px_color-mix(in_oklab,var(--color-danger-foreground)_20%,transparent)] text-danger-foreground hover:[&[href],&[type]]:opacity-75",
      // The neutral member of the `Tone` vocabulary, so a tone can map straight
      // to a variant. Renders like `secondary`; kept distinct because its
      // meaning (a muted status) is not `secondary`'s (a generic chip).
      neutral: "bg-background shadow-edge hover:[&[href],&[type]]:bg-muted",
    },
    size: {
      sm: "px-1 py-px gap-1 text-[0.6875rem]",
      md: "px-1.5 py-0.75 gap-1.5 text-xs",
      lg: "px-2 py-1 gap-2 text-sm rounded-md",
    },
  },

  defaultVariants: {
    variant: "soft",
    size: "md",
  },
})

type BadgeProps = Omit<useRender.ComponentProps<"span">, "prefix"> &
  VariantProps<typeof badgeVariants> & {
    /** The slot to be rendered before the label. */
    prefix?: ReactNode

    /** The slot to be rendered after the label. */
    suffix?: ReactNode
  }

const badgeAffixClasses = "shrink-0 size-[1.1em]"

function Badge({
  children,
  className,
  render,
  variant,
  size,
  prefix,
  suffix,
  ...rest
}: BadgeProps) {
  const props = mergeProps<"span">(
    {
      className: badgeVariants({ variant, size, className }),
      children: (
        <>
          {slot(prefix, { className: badgeAffixClasses })}
          {children}
          {slot(suffix, { className: badgeAffixClasses })}
        </>
      ),
    },
    rest,
  )

  return useRender({ defaultTagName: "span", render, props })
}

export { Badge, badgeVariants }
