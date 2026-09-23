import { useRender } from "@base-ui/react/use-render"
import { type ComponentProps, isValidElement, type ReactNode } from "react"
import { cn, variants, type VariantProps } from "../lib/variants"
import { cardSurfaceClasses } from "./card"
import { FormattedNumber, type NumberFormat } from "./formatted-number"

const stripVariants = variants({
  // Stacked in a tighter cut (see the item) until there is room for one row: two-up on a
  // phone, three-up from a tablet, then a flex row that fits however many stats there are.
  // A short last row stretches to the strip's edge instead of leaving an empty cell: a lone
  // last tile spans the row on a phone, and at three-up the last tile takes whatever the row
  // has left (four stats read three and one, five read three and two).
  // A container, so a figure can be sized against the whole strip rather than its own cell.
  base: [
    "@container group/strip grid grid-cols-2 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2",
    "sm:grid-cols-3 sm:[&>*:last-child:nth-child(3n+1)]:col-span-3 sm:[&>*:last-child:nth-child(3n+2)]:col-span-2",
  ],

  variants: {
    variant: {
      // A white card of figures on its own, divided by full-height hairlines.
      plain: cardSurfaceClasses,
      // The same row as a band of the card it shares with something else, most often the
      // chart the selected figure draws: no surface of its own, and the panel below it
      // carries the hairline that closes the band.
      track: "",
    },

    // Where the stacked grid gives way to one row. A cell of that row is the full width over
    // the number of stats, so how early it can happen is the caller's to know. `lg` carries
    // up to four stats, which are comfortable on a laptop. `wide` carries up to six with a
    // change beside each label: a label of about twelve characters plus a percentage holds
    // from 1360px up and clips at `xl`.
    row: {
      lg: "lg:flex lg:flex-wrap",
      wide: "min-[1360px]:flex min-[1360px]:flex-wrap",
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
    <div data-row={row ?? "lg"} className={stripVariants({ variant, row, className })} {...props} />
  )
}

// Sized against the strip (`cqw`, the strip being the container) rather than its own cell, so
// every figure in a strip comes out the same size. The share follows the layout: half the
// strip per cell while the grid is two-up, a third three-up, and in one row the most cells
// the row variant carries: a quarter for `lg`, a sixth for `wide`. Measured: ~26px on a
// phone; in one row, the 28px cap from about 850px of `lg` strip and 1270px of `wide` strip,
// with the 18px floor never binding. Tabular digits are wider than proportional ones, so the
// shares are 3.3% and 2.2% and the cap 28: a "$30.6K" beside its "vs $9.3K" still fits its
// cell.
const valueClasses = cn(
  // Tabular, so a figure that repolls in place or steps on a range change does not nudge
  // what sits beside it.
  "mt-0.5 truncate font-display font-semibold tracking-[-0.01em] text-[clamp(1.125rem,8cqw,1.75rem)] leading-[1.3] tabular-nums sm:mt-1",
  "sm:text-[clamp(1.125rem,5cqw,1.75rem)]",
  "group-data-[row=lg]/strip:lg:text-[clamp(1.125rem,3.3cqw,1.75rem)]",
  "group-data-[row=wide]/strip:min-[1360px]:text-[clamp(1.125rem,2.2cqw,1.75rem)]",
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
        // The inset scales with the strip like the figure does, so a cell keeps its proportions
        // from a phone (16/12) up to the full desktop row (24/20).
        "relative min-w-0 flex-1 px-[clamp(1rem,2cqw,1.5rem)] py-[clamp(0.75rem,1.5cqw,1.25rem)] text-start",
        // Hairline divider before every neighbour: between the columns while the strip is
        // stacked, then between the cells of the single row. Hidden on whichever item starts
        // a row, which is every other one at two-up and every third at three-up.
        "before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-border",
        "first:before:hidden max-sm:[&:nth-child(odd)]:before:hidden",
        "group-data-[row=lg]/strip:sm:max-lg:[&:nth-child(3n+1)]:before:hidden",
        "group-data-[row=wide]/strip:sm:max-[1360px]:[&:nth-child(3n+1)]:before:hidden",
        // And one above every row after the first while the strip is stacked: from the third
        // item at two-up, the fourth at three-up. The single row has nothing above it.
        "after:absolute after:inset-x-0 after:top-0 after:hidden after:h-px after:bg-border",
        "max-sm:[&:nth-child(n+3)]:after:block",
        "group-data-[row=lg]/strip:sm:max-lg:[&:nth-child(n+4)]:after:block",
        "group-data-[row=wide]/strip:sm:max-[1360px]:[&:nth-child(n+4)]:after:block",
        // The cells run flush to the strip's edges, so the selected one is a soft fill over
        // the full cell with no radius, and the hairlines either side of it stay. The value
        // is full-strength whichever way; the label is muted until the cell is selected.
        "data-selected:bg-muted data-selected:[&_[data-label]]:text-foreground",
        // A hovered cell takes half the fill, so the selected one still reads as the one on.
        "[&:is(button)]:hover:not-data-selected:bg-muted/50",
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
