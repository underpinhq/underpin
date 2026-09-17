import { useRender } from "@base-ui/react/use-render"
import { type ComponentProps, isValidElement, type ReactNode } from "react"
import { cn, variants, type VariantProps } from "../lib/variants"
import { cardSurfaceClasses } from "./card"
import { FormattedNumber, type NumberFormat } from "./formatted-number"

const stripVariants = variants({
  // Stacked in a tighter cut (see the item) until there is room for one row: two-up on a
  // phone, three-up from a tablet, then a flex row that fits however many stats there are.
  // A lone last tile spans the row on a phone.
  // A container, so a figure can be sized against the whole strip rather than its own cell.
  base: "@container group/strip grid grid-cols-2 gap-y-2 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-3",

  variants: {
    variant: {
      // A white card of figures, divided by full-height hairlines.
      plain: cardSurfaceClasses,
      // A bare row where the selected figure is the only filled cell, like the label bar on
      // a breakdown row; for strips that drive the panel beside them.
      // 12px, so the divider has the same air on either side whichever way the strip is
      // laid out.
      track: "gap-x-3",
    },

    // Where the stacked grid gives way to one row. A cell of that row is the full width over
    // the number of stats, so how early it can happen is the caller's to know: three stats
    // are comfortable on a laptop, six are not. `wide` is measured for six with a change
    // beside each label: a label of about twelve characters plus a percentage holds from
    // 1360px up and clips at `xl`.
    row: {
      lg: "lg:flex lg:flex-wrap lg:gap-y-0",
      wide: "min-[1360px]:flex min-[1360px]:flex-wrap min-[1360px]:gap-y-0",
    },
  },

  defaultVariants: {
    variant: "plain",
    row: "lg",
  },
})

type StatStripProps = ComponentProps<"div"> & VariantProps<typeof stripVariants>

function StatStrip({ className, variant, row, ...props }: StatStripProps) {
  return (
    <div
      data-variant={variant ?? "plain"}
      data-row={row ?? "lg"}
      className={stripVariants({ variant, row, className })}
      {...props}
    />
  )
}

// Sized against the strip (`cqw`, the strip being the container) rather than its own cell, so a
// figure comes out the same size whether the strip holds four stats or six. The share follows
// the layout instead of the count: half the strip per cell while the grid is two-up, a third
// three-up, and a sixth once the cells sit in one row, six being the most a row carries.
// Measured: ~26px on a phone, the 32px cap from a tablet up, with the 18px floor never binding
// above a ~220px strip.
const valueClasses = cn(
  "mt-0.5 truncate font-display font-semibold text-[clamp(1.125rem,8cqw,2rem)] leading-[1.5]",
  "sm:text-[clamp(1.125rem,5cqw,2rem)]",
  "group-data-[row=lg]/strip:lg:text-[clamp(1.125rem,3cqw,2rem)]",
  "group-data-[row=wide]/strip:min-[1360px]:text-[clamp(1.125rem,3cqw,2rem)]",
)

type StatStripItemProps = Omit<useRender.ComponentProps<"div">, "children"> & {
  label: string
  /**
   * A number (or a string) is formatted with `format`; any other node renders as is.
   */
  value: ReactNode
  format?: NumberFormat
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
        "before:absolute before:inset-y-0 before:-left-px before:w-px before:bg-border",
        "first:before:hidden max-sm:[&:nth-child(odd)]:before:hidden",
        "group-data-[row=lg]/strip:sm:max-lg:[&:nth-child(3n+1)]:before:hidden",
        "group-data-[row=wide]/strip:sm:max-[1360px]:[&:nth-child(3n+1)]:before:hidden",
        // The plain strip hides it around the selected fill and keeps its cells flush; the
        // track keeps it, centered in its 12px gap.
        "group-data-[variant=plain]/strip:data-selected:before:hidden group-data-[variant=plain]/strip:[[data-selected]+&]:before:hidden",
        "group-data-[variant=track]/strip:before:-left-1.5",
        "[&:is(button)]:hover:not-data-selected:bg-muted",
        // Plain card: roomier cells, full-height dividers, selected item on a soft fill.
        "group-data-[variant=plain]/strip:rounded-none group-data-[variant=plain]/strip:px-5 group-data-[variant=plain]/strip:py-4 group-data-[variant=plain]/strip:before:inset-y-0 group-data-[variant=plain]/strip:before:left-0",
        "group-data-[variant=plain]/strip:data-selected:bg-muted",
        // Track: the selected item is a solid fill, no border, no shadow. The value stays
        // full-strength whichever way; the label is muted on unselected tiles and full on the
        // selected one.
        "group-data-[variant=track]/strip:data-selected:bg-muted",
        "group-data-[variant=track]/strip:data-selected:[&_[data-label]]:text-foreground",
        className,
      ),
      children: (
        <>
          <p
            data-label
            className="flex items-baseline justify-between gap-2 text-muted-foreground text-sm"
          >
            <span className="min-w-0 truncate">{label}</span>
            {trend && <span className="shrink-0">{trend}</span>}
          </p>

          <p data-value className={valueClasses}>
            {isValidElement(value) || (typeof value !== "number" && typeof value !== "string") ? (
              value
            ) : (
              <FormattedNumber value={value} format={format} />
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
