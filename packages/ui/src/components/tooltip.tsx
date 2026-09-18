"use client"

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { type ComponentProps, Fragment, type ReactElement, type ReactNode } from "react"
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
        <div className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
          {figures.map((figure, index) => (
            <Fragment key={index}>
              <span className={tooltipLabelClasses}>{figure.label}</span>
              {/* The figures carry the weight and the labels are muted, so the eye runs down
                  the numbers and reads a label only where it stops. */}
              <span className="text-right font-medium tabular-nums">{figure.value}</span>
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
 * left-aligned and roomier, for a stack of labelled figures rather than a sentence. The
 * panel has a floor as well as a ceiling on its width, so a short report ("Russia", four
 * figures) gets the same room as a long one and the two never read as different tooltips.
 */
type TooltipVariant = "default" | "rich"

const tooltipVariantClasses: Record<TooltipVariant, string> = {
  default: "max-w-60 inline-flex items-center gap-2 px-3 py-1.5 text-center",
  rich: "pointer-events-none block min-w-44 max-w-72 px-3 py-2 text-start",
}

/** The tooltip surface with a variant's shape: what every tooltip panel in the app is made of. */
function tooltipPanelClasses(variant: TooltipVariant) {
  return cn(tooltipSurfaceClasses, tooltipVariantClasses[variant])
}

/**
 * A tooltip's panel on its own, for a surface something other than the tooltip primitive
 * positions: a chart's hover card, a map's. It looks exactly like `TooltipContent`, which
 * it shares its classes with, so a report reads the same wherever it pops up.
 */
function TooltipPanel({
  variant = "default",
  className,
  ...props
}: ComponentProps<"div"> & { variant?: TooltipVariant }) {
  return <div className={cn(tooltipPanelClasses(variant), className)} {...props} />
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
            "relative z-50 text-pretty",
            tooltipPanelClasses(variant),
            popoverAnimationClasses,
            className,
          )}
          {...props}
        >
          {children}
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
      disableHoverablePopup
      onOpenChange={onOpenChange}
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

export { Tooltip, TooltipRoot, TooltipTrigger, TooltipContent, TooltipPanel, TooltipProvider }
