"use client"

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { Fragment, type ReactElement, type ReactNode } from "react"
import { popoverAnimationClasses, tooltipLabelClasses, tooltipSurfaceClasses } from "../lib/classes"
import { cn } from "../lib/variants"

export interface TooltipFigure {
  label: ReactNode
  value: ReactNode
}

/**
 * A heading over a small table of labelled figures — what a tooltip holds when it reports on
 * something rather than explaining a control. One component so every such tooltip in the app
 * is composed the same way, whichever surface raised it: a breakdown row, a point on a chart.
 * The figures right-align as a block against the labels, so the numbers read down a column.
 */
export function TooltipFigures({
  title,
  figures,
}: {
  title?: ReactNode
  figures: TooltipFigure[]
}) {
  return (
    <>
      {title && <div className="font-medium break-words">{title}</div>}
      {figures.length > 0 && (
        <div className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
          {figures.map((figure, index) => (
            <Fragment key={index}>
              <span className={tooltipLabelClasses}>{figure.label}</span>
              <span className="text-right tabular-nums">{figure.value}</span>
            </Fragment>
          ))}
        </div>
      )}
    </>
  )
}

const TooltipProvider = TooltipPrimitive.Provider
const TooltipRoot = TooltipPrimitive.Root
const TooltipTrigger = TooltipPrimitive.Trigger

/**
 * `default` is one short centred line beside its anchor. `rich` is a small panel: wider,
 * left-aligned and roomier, for a stack of labelled figures rather than a sentence.
 */
type TooltipVariant = "default" | "rich"

const tooltipVariantClasses: Record<TooltipVariant, string> = {
  default: "max-w-60 inline-flex items-center gap-2 px-3 py-1.5 text-center",
  rich: "pointer-events-none block max-w-72 px-3 py-2 text-start",
}

/**
 * The pointer from the popup to its anchor: a square of the same fill turned on its corner,
 * half of it outside the popup's edge. Base UI places it along the anchor and says which side
 * the popup is on.
 */
function TooltipArrow() {
  return (
    <TooltipPrimitive.Arrow className="size-2 rotate-45 bg-foreground data-[side=bottom]:-top-1 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-1" />
  )
}

function TooltipContent({
  className,
  sideOffset = 6,
  side,
  align,
  variant = "default",
  children,
  ...props
}: TooltipPrimitive.Popup.Props &
  Pick<TooltipPrimitive.Positioner.Props, "sideOffset" | "side" | "align"> & {
    variant?: TooltipVariant
  }) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        sideOffset={sideOffset}
        side={side}
        align={align}
        className="isolate z-50"
      >
        <TooltipPrimitive.Popup
          className={cn(
            "relative z-50 text-pretty will-change-[transform,opacity]",
            tooltipSurfaceClasses,
            tooltipVariantClasses[variant],
            popoverAnimationClasses,
            className,
          )}
          {...props}
        >
          {children}
          <TooltipArrow />
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  )
}

type TooltipProps = Omit<TooltipPrimitive.Root.Props, "children"> &
  Pick<TooltipPrimitive.Positioner.Props, "side" | "align"> & {
    children: ReactElement
    tooltip: ReactNode
    variant?: TooltipVariant
  }

function Tooltip({
  children,
  tooltip,
  side,
  align,
  variant = "default",
  open,
  defaultOpen,
  onOpenChange,
  ...rest
}: TooltipProps) {
  if (!tooltip) {
    return children
  }

  return (
    // A tooltip explains or reports; nothing in it is clicked, so it closes the moment the pointer
    // leaves the trigger rather than lingering while the pointer crosses the popup itself.
    <TooltipRoot
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      disableHoverablePopup
      {...rest}
    >
      <TooltipTrigger render={children} />

      {/* No TooltipPortal here: TooltipContent opens its own. Nesting them appended a second,
          empty div to <body> for every mounted tooltip. */}
      <TooltipContent side={side} align={align} variant={variant}>
        {tooltip}
      </TooltipContent>
    </TooltipRoot>
  )
}

export { Tooltip, TooltipRoot, TooltipTrigger, TooltipContent, TooltipProvider }
