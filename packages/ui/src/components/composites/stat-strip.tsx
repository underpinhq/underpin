"use client"

import { useRender } from "@base-ui/react/use-render"
import {
  type ComponentProps,
  isValidElement,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useId,
  useRef,
} from "react"
import { figureClasses } from "../../lib/classes"
import { cn, variants, type VariantProps } from "../../lib/variants"
import { cardSurfaceClasses } from "../primitives/card"
import { Collapse } from "../primitives/collapse"
import { FormattedNumber, type NumberFormat } from "../primitives/formatted-number"
import { Skeleton } from "../primitives/skeleton"

const stripVariants = variants({
  // A strip of four items stays in two columns until all four fit on one row.
  base: [
    "@container group/strip grid grid-cols-2 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2",
    "sm:grid-cols-3 sm:[&:has(>:nth-child(4):last-child)]:grid-cols-2",
    "sm:[&>*:last-child:nth-child(3n+1):not(:nth-child(4))]:col-span-3 sm:[&>*:last-child:nth-child(3n+2)]:col-span-2",
  ],

  variants: {
    variant: {
      plain: cardSurfaceClasses,
      track: "not-first:border-t",
    },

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

const MIN_FIT = 0.5

// Infer full widths from the current scale to fit localised values without a second layout.
function useFigureFit() {
  const ref = useRef<HTMLDivElement>(null)

  const fit = useCallback(() => {
    const strip = ref.current
    if (!strip) return

    const stored = Number(strip.style.getPropertyValue("--stat-fit"))
    const current = Number.isFinite(stored) && stored > 0 ? stored : 1
    let scale = 1

    // Measure the text itself because the ellipsis hides overflow from `scrollWidth`.
    for (const text of strip.querySelectorAll<HTMLElement>("[data-value] > [data-figure]")) {
      const line = text.parentElement
      // A hidden cell has zero width and would shrink every visible value.
      if (!line || line.offsetParent === null) continue

      const available = line.clientWidth - 2
      const needed = text.getBoundingClientRect().width / current
      if (available <= 0 || needed <= 0) continue
      if (needed > available) scale = Math.min(scale, available / needed)
    }

    // Round down so a subpixel overflow cannot truncate the last digit.
    const next = Math.max(MIN_FIT, Math.floor(scale * 100) / 100)
    if (next !== current) strip.style.setProperty("--stat-fit", String(next))
  }, [])

  useLayoutEffect(fit)

  // Ignore height changes because resizing the text can trigger the observer again.
  useLayoutEffect(() => {
    const strip = ref.current
    if (!strip) return

    let width = 0
    const observer = new ResizeObserver(([entry]) => {
      if (!entry || entry.contentRect.width === width) return
      width = entry.contentRect.width
      fit()
    })

    observer.observe(strip)
    return () => observer.disconnect()
  }, [fit])

  return ref
}

interface StatStripProps
  extends Omit<ComponentProps<"div">, "ref">, VariantProps<typeof stripVariants> {}

/** Groups metrics in a responsive grid. Values scale together to fit the longest figure. */
function StatStrip({ className, variant, row, ...props }: StatStripProps) {
  const ref = useFigureFit()

  return (
    <div
      ref={ref}
      data-row={row ?? "lg"}
      className={stripVariants({ variant, row, className })}
      {...props}
    />
  )
}

// Use the strip width so figures in different cells share one font size.
const valueClasses = cn(
  figureClasses,
  "mt-0.5 truncate text-[calc(clamp(1.125rem,8cqw,1.75rem)*var(--stat-fit,1))] leading-figure sm:mt-1",
  "sm:text-[calc(clamp(1.125rem,5cqw,1.75rem)*var(--stat-fit,1))]",
  "group-data-[row=lg]/strip:lg:text-[calc(clamp(1.125rem,3.3cqw,1.75rem)*var(--stat-fit,1))]",
  "group-data-[row=wide]/strip:min-[1360px]:text-[calc(clamp(1.125rem,2.2cqw,1.75rem)*var(--stat-fit,1))]",
)

type StatStripItemProps = Omit<useRender.ComponentProps<"div">, "children" | "onSelect"> & {
  label: string
  /** Accessible name for an abbreviated label. */
  name?: string
  /** `format` applies to strings and numbers. Other nodes render as supplied. */
  value: ReactNode
  format?: NumberFormat
  hint?: ReactNode
  /** Keep `hint` set during the closing animation. */
  hintHidden?: boolean
  /** Explain the metric to screen reader users who cannot see its tooltip. */
  description?: ReactNode
  trend?: ReactNode
  /** Keeps the label and hint visible while the value loads. */
  loading?: boolean
  selected?: boolean
  /** Turns the metric into a toggle button. Set `selected` to indicate the active metric. */
  onSelect?: () => void
}

/** Shows one metric with an optional trend and hint. */
function StatStripItem({
  label,
  name,
  value,
  format,
  hint,
  hintHidden,
  description,
  trend: loadedTrend,
  loading,
  selected,
  onSelect,
  render,
  className,
  ...props
}: StatStripItemProps) {
  const id = useId()
  const trend = loading ? undefined : loadedTrend
  const descriptionId = description ? `${id}-description` : undefined
  // Keep the visible text in the accessible name so voice controls can match it.
  const button =
    onSelect &&
    ((buttonProps: ComponentProps<"button">) => (
      <button
        {...buttonProps}
        type="button"
        aria-pressed={!!selected}
        onClick={event => {
          buttonProps.onClick?.(event)
          onSelect()
        }}
      />
    ))

  return useRender({
    render: render ?? button,
    defaultTagName: "div",
    props: {
      "aria-describedby": descriptionId,
      "data-selected": selected ? true : undefined,
      className: cn(
        "group/stat relative min-w-0 flex-1 px-[clamp(1rem,2cqw,1.5rem)] py-[clamp(0.75rem,1.5cqw,1.25rem)] text-start",
        // In a grid of four, the third cell starts a new row even at the three-column breakpoint.
        "before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-edge",
        "first:before:hidden max-sm:[&:nth-child(odd)]:before:hidden",
        "group-data-[row=lg]/strip:sm:max-lg:[&:nth-child(3n+1):not(:nth-child(4):last-child)]:before:hidden",
        "group-data-[row=lg]/strip:sm:max-lg:[&:nth-child(3):nth-last-child(2)]:before:hidden",
        "group-data-[row=wide]/strip:sm:max-[1360px]:[&:nth-child(3n+1):not(:nth-child(4):last-child)]:before:hidden",
        "group-data-[row=wide]/strip:sm:max-[1360px]:[&:nth-child(3):nth-last-child(2)]:before:hidden",
        "after:absolute after:inset-x-0 after:top-0 after:hidden after:h-px after:bg-edge",
        "max-sm:[&:nth-child(n+3)]:after:block",
        "group-data-[row=lg]/strip:sm:max-lg:[&:nth-child(n+4)]:after:block",
        "group-data-[row=lg]/strip:sm:max-lg:[&:nth-child(3):nth-last-child(2)]:after:block",
        "group-data-[row=wide]/strip:sm:max-[1360px]:[&:nth-child(n+4)]:after:block",
        "group-data-[row=wide]/strip:sm:max-[1360px]:[&:nth-child(3):nth-last-child(2)]:after:block",
        "data-selected:[&_[data-label]]:text-ink",
        "[&:is(button)]:hover:not-data-selected:[&_[data-label]]:text-ink-secondary",
        // Inset the focus ring so the card cannot clip it.
        "focus-visible:outline-offset-[-2px]",
        className,
      ),
      children: (
        <>
          <span
            aria-hidden
            className={cn(
              "absolute inset-x-0 bottom-0 h-0.5 bg-chart-1 opacity-0",
              onSelect && "group-hover/stat:opacity-35",
              "group-data-selected/stat:opacity-100!",
            )}
          />
          <p
            data-label
            className="flex items-baseline justify-between gap-2 text-ink-muted text-sm"
          >
            <span className="min-w-0 truncate">
              {name ? (
                <>
                  <span aria-hidden>{label}</span>
                  <span className="sr-only">{name}</span>
                </>
              ) : (
                label
              )}
            </span>
            {trend && <span className="shrink-0">{trend}</span>}
          </p>

          {/* Keep the description out of the button name. */}
          {description && (
            <span id={descriptionId} aria-hidden={onSelect ? true : undefined} className="sr-only">
              {description}
            </span>
          )}

          <p data-value className={valueClasses}>
            <span data-figure>
              {loading ? (
                <Skeleton
                  render={<span />}
                  className="inline-block h-[1em] w-[3.5em] bg-fill-strong align-middle"
                />
              ) : isValidElement(value) ||
                (typeof value !== "number" && typeof value !== "string") ? (
                value
              ) : (
                <FormattedNumber value={value} format={format} />
              )}
            </span>
          </p>

          {hint && (
            <Collapse open={!hintHidden} className={hintHidden ? "duration-200" : undefined}>
              <p
                aria-hidden={hintHidden ? true : undefined}
                className={cn(
                  "truncate text-ink-muted text-sm",
                  "transition-[translate,filter] duration-250 ease-out-expo motion-reduce:transition-none",
                  hintHidden && "-translate-y-1.5 blur-[4px]",
                )}
              >
                {hint}
              </p>
            </Collapse>
          )}
        </>
      ),
      ...props,
    },
  })
}

export { StatStrip, StatStripItem }
