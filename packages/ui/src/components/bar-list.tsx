import { useRender } from "@base-ui/react/use-render"
import type { Format } from "@number-flow/react"
import type { ComponentProps, CSSProperties, ReactNode } from "react"
import { ArrowUpRightIcon } from "../lib/icons"
import { cn } from "../lib/variants"
import { AnimatedNumber } from "./animated-number"
import { Skeleton } from "./skeleton"

/**
 * Ranked breakdown list: each row is a label sitting on a soft bar whose width is the row's
 * share of the largest value, measured across the label column, with the value right-aligned
 * beside it. Rows are plain divs by default — a row that links out carries its `href` on the
 * arrow beside the label. Pass `render={<button type="button" />}` (or a link) to make the
 * whole row a click target, e.g. click-to-filter.
 */
function BarListRoot({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1", className)} {...props} />
}

const rowClasses = "flex h-7.5 w-full items-center gap-3 pr-2.5"

export type BarListRowProps = Omit<useRender.ComponentProps<"div">, "children"> & {
  /**
   * Row text; string labels truncate.
   */
  label: ReactNode
  /**
   * Plain-text row name for the link's aria label, when `label` isn't a string.
   */
  name?: string
  /**
   * Leading visual (favicon, flag, icon tile), 16px.
   */
  icon?: ReactNode
  value: number
  /**
   * The largest value in the list; the bar spans `value / max` of the row.
   */
  max: number
  /**
   * Bar width as a fraction of the row, overriding `value / max`: e.g. a rank ladder so the
   * bars hold still while the rows' labels and values change under them.
   */
  share?: number
  format?: Format
  /**
   * An extra figure (revenue, conversion rate) in its own muted column before the value.
   */
  secondaryValue?: number | string
  secondaryFormat?: Format
  /**
   * Rendered after the value inside its column, e.g. a share of the total revealed on hover.
   */
  suffix?: ReactNode
  /**
   * Spin the figures to new values (default). Off, they swap at once, which reads better
   * when a row's position may hold a different thing after a change; the bar still glides.
   */
  animated?: boolean
  /**
   * External URL, shown as an arrow beside the label that opens in a new tab. Don't combine
   * with a `render` that makes the row itself a button or link — nested interactive content.
   */
  href?: string
}

function BarListRow({
  label,
  name,
  icon,
  value,
  max,
  share: shareOverride,
  format,
  secondaryValue,
  secondaryFormat,
  suffix,
  animated = true,
  href,
  render,
  className,
  style,
  ...props
}: BarListRowProps) {
  const share = shareOverride ?? (max > 0 ? Math.max(value / max, 0) : 0)

  return useRender({
    render,
    defaultTagName: "div",
    props: {
      className: cn(
        rowClasses,
        "group/bar relative rounded-md text-start text-sm",
        // Rendered as a button or link, the row reads as a target: pointer, soft hover fill
        // and the shared focus outline.
        "[&:is(button,a)]:cursor-pointer [&:is(button,a)]:hover:bg-foreground/3",
        "focus-visible:outline-[3px] focus-visible:outline-border/50",
        className,
      ),
      style: { "--bar-share": share, ...style } as CSSProperties,
      children: (
        <>
          {/* The bar spans the whole row, so a 100% share runs edge to edge behind label and
              value alike; the text sits above it. */}
          <div
            aria-hidden
            className="absolute inset-y-0 left-0 w-[calc(var(--bar-share)*100%)] min-w-1.5 origin-left animate-fill-bar rounded-md bg-muted transition-[width] duration-500 ease-out-expo"
          />

          <div className="relative flex h-full min-w-0 flex-1 items-center gap-2 pl-2.5">
            {icon && (
              <span className="relative flex size-4 shrink-0 items-center justify-center">
                {icon}
              </span>
            )}
            <span className="relative min-w-0 truncate">{label}</span>

            {href && (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                data-row-link
                aria-label={`Open ${name ?? (typeof label === "string" ? label : "this row")} in a new tab`}
                // Its own flex item, never inside the label: a truncating label would clip
                // the arrow away. `z-10` keeps it clickable under a row-sized overlay button
                // (click-to-filter); a coarse pointer gets a target grown around the glyph,
                // with the negative margin keeping the row's layout.
                className="relative z-10 flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground pointer-coarse:-mx-1 pointer-coarse:size-7"
              >
                <ArrowUpRightIcon className="size-3.5" />
              </a>
            )}
          </div>

          {secondaryValue !== undefined && (
            <span className="relative min-w-16 shrink-0 text-right text-muted-foreground tabular-nums">
              <AnimatedNumber value={secondaryValue} format={secondaryFormat} animated={animated} />
            </span>
          )}

          <span className="relative min-w-12 shrink-0 text-right font-medium text-muted-foreground tabular-nums">
            <AnimatedNumber value={value} format={format} animated={animated} />
            {suffix}
          </span>
        </>
      ),
      ...props,
    },
  })
}

/**
 * Label bars step down like a ranked list would, so the swap to data reads as a fill-in
 * rather than a reflow.
 */
const skeletonShares = ["70%", "55%", "45%", "35%", "30%"] as const

export type BarListSkeletonProps = ComponentProps<"div"> & {
  /**
   * Rows to draw, matching the list that replaces it.
   */
  rows?: number
}

/**
 * Loading stand-in at the exact row height of `BarList.Row`, so swapping in data causes no
 * layout shift; `Skeleton` is already the bars' colour.
 */
function BarListSkeleton({ rows = 5, className, ...props }: BarListSkeletonProps) {
  return (
    <BarListRoot aria-hidden className={className} {...props}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={cn(rowClasses, "relative")}>
          <Skeleton
            className="absolute inset-y-0 left-0"
            style={{ width: skeletonShares[index % skeletonShares.length] }}
          />
          <div className="min-w-0 flex-1" />
          <Skeleton className="relative h-3.5 w-8 shrink-0" />
        </div>
      ))}
    </BarListRoot>
  )
}

const BarList = Object.assign(BarListRoot, { Row: BarListRow, Skeleton: BarListSkeleton })

export { BarList }
