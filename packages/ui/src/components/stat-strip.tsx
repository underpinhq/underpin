import { useRender } from "@base-ui/react/use-render"
import type { Format } from "@number-flow/react"
import { type ComponentProps, isValidElement, type ReactNode } from "react"
import { cn, variants, type VariantProps } from "../lib/variants"
import { AnimatedNumber } from "./animated-number"
import { cardSurfaceClasses } from "./card"

const stripVariants = variants({
  // Stacked in a tighter cut (see the item) until there is room for one row: two-up on a
  // phone, three-up on a tablet, then a flex row that fits however many stats there are.
  // A lone last tile spans the row on a phone.
  base: "group/strip grid grid-cols-2 gap-y-1 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-3 lg:flex lg:flex-wrap lg:gap-y-0",

  variants: {
    variant: {
      // A white card of figures, divided by full-height hairlines.
      plain: cardSurfaceClasses,
      // A bare row where the selected figure is the only filled cell, like the label bar on
      // a breakdown row; for strips that drive the panel beside them.
      // 8px, so the divider has the same air on either side whichever way the strip is
      // laid out.
      track: "gap-x-2",
    },
  },

  defaultVariants: {
    variant: "plain",
  },
})

type StatStripProps = ComponentProps<"div"> & VariantProps<typeof stripVariants>

function StatStrip({ className, variant, ...props }: StatStripProps) {
  return (
    <div
      data-variant={variant ?? "plain"}
      className={cn(stripVariants({ variant, className }))}
      {...props}
    />
  )
}

type StatStripItemProps = Omit<useRender.ComponentProps<"div">, "children"> & {
  label: string
  /**
   * A number (or a string with a `format`) spins through `AnimatedNumber`; any other node,
   * e.g. two `AnimatedNumber`s composing "1m 38s", renders as is.
   */
  value: ReactNode
  format?: Format
  hint?: string
  /**
   * Rendered at the end of the label row, e.g. a change against a previous period.
   */
  trend?: ReactNode
  /**
   * Marks the item as the one driving the panel beside it. Pass `render={<button ... />}`
   * to make it selectable.
   */
  selected?: boolean
}

function StatStripItem({
  label,
  value,
  format,
  hint,
  trend,
  selected,
  render,
  className,
  ...props
}: StatStripItemProps) {
  return useRender({
    render,
    defaultTagName: "div",
    props: {
      "data-selected": selected || undefined,
      className: cn(
        "relative min-w-0 flex-1 rounded-md px-3 py-2 text-start sm:px-4 sm:py-3",
        // Hairline divider before every neighbour: between the columns while the strip is
        // stacked, then between the cells of the single row at lg. Hidden on whichever item
        // starts a row, which is every other one at two-up and every third at three-up.
        "before:absolute before:inset-y-2 before:-left-px before:w-px before:bg-border",
        "first:before:hidden max-sm:[&:nth-child(odd)]:before:hidden sm:max-lg:[&:nth-child(3n+1)]:before:hidden",
        // The plain strip hides it around the selected fill and keeps its cells flush; the
        // track keeps it, centered in its 12px gap.
        "group-data-[variant=plain]/strip:data-selected:before:hidden group-data-[variant=plain]/strip:[[data-selected]+&]:before:hidden",
        "group-data-[variant=track]/strip:before:-left-1",
        "[&:is(button)]:hover:not-data-selected:bg-foreground/3",
        // Plain card: roomier cells, full-height dividers, selected item on a soft fill.
        "group-data-[variant=plain]/strip:rounded-none group-data-[variant=plain]/strip:px-5 group-data-[variant=plain]/strip:py-4 group-data-[variant=plain]/strip:before:inset-y-0 group-data-[variant=plain]/strip:before:left-0",
        "group-data-[variant=plain]/strip:data-selected:bg-muted",
        // Track: the selected item is a solid fill, no border, no shadow; unselected figures recede.
        "group-data-[variant=track]/strip:data-selected:bg-muted",
        "group-data-[variant=track]/strip:not-data-selected:[&_[data-value]]:text-muted-foreground",
        className,
      ),
      children: (
        <>
          <p className="flex items-baseline justify-between gap-2 text-muted-foreground text-sm">
            <span className="min-w-0 truncate">{label}</span>
            {trend && <span className="shrink-0">{trend}</span>}
          </p>

          {/* Fixed line heights (28px / 36px) equal NumberFlow's rendered box at text-lg / text-2xl,
              so a string value ("—", "0:00") sits at exactly the same height as an animated one. */}
          <p
            data-value
            // Clipped, but no ellipsis: NumberFlow lays each digit out in its own box, so
            // the browser paints the "…" over the digits instead of after them.
            className="mt-0.5 overflow-hidden whitespace-nowrap font-display font-semibold text-lg leading-7 tabular-nums sm:text-2xl sm:leading-9"
          >
            {isValidElement(value) || (typeof value !== "number" && typeof value !== "string") ? (
              value
            ) : (
              <AnimatedNumber value={value} format={format} />
            )}
          </p>

          {hint && <p className="truncate text-muted-foreground text-xs">{hint}</p>}
        </>
      ),
      ...props,
    },
  })
}

export { StatStrip, StatStripItem }
