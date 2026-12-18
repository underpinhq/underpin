"use client"

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { type ComponentProps, type ReactElement, type ReactNode } from "react"
import {
  tooltipAnimationClasses,
  tooltipLabelClasses,
  tooltipSurfaceClasses,
} from "../../lib/classes"
import { mergeClassName } from "../../lib/merge-class-name"
import { cn } from "../../lib/variants"

export interface TooltipFigure {
  label: ReactNode
  value: ReactNode
}

/** Lists labelled values under an optional heading in a rich tooltip. */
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
        <div className="mt-1.5 flex flex-col gap-1">
          {figures.map((figure, index) => (
            <div key={index} className="flex flex-wrap items-start gap-x-6 gap-y-0.5">
              <span className={cn(tooltipLabelClasses, "min-w-0 flex-[1_1_6ch] wrap-anywhere")}>
                {figure.label}
              </span>
              <span className="ms-auto max-w-full text-right font-medium wrap-anywhere tabular-nums">
                {figure.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

const TooltipRoot = TooltipPrimitive.Root
const TooltipTrigger = TooltipPrimitive.Trigger

type TooltipVariant = "default" | "rich"

const tooltipVariantClasses: Record<TooltipVariant, string> = {
  default:
    "tooltip-inverse max-w-[min(32rem,calc(100vw-2rem))] inline-flex items-center gap-2 rounded-sm px-2 py-0.75 text-start",
  rich: "pointer-events-none block min-w-44 max-w-72 rounded-md px-3 py-2 text-start shadow-raised",
}

function tooltipPanelClasses(variant: TooltipVariant) {
  return cn(tooltipSurfaceClasses, tooltipVariantClasses[variant])
}

/** Use the panel alone when a chart or map positions its own tooltip. */
function TooltipPanel({
  variant = "default",
  className,
  ...props
}: ComponentProps<"div"> & { variant?: TooltipVariant }) {
  return <div className={cn(tooltipPanelClasses(variant), className)} {...props} />
}

function TooltipArrow() {
  return (
    <TooltipPrimitive.Arrow
      className={cn(
        "tooltip-arrow relative block h-[6px] w-3 overflow-clip",
        // Offsets start inside the border. Overlap it so the arrow joins the panel.
        "data-[side=bottom]:-top-[6px]",
        "data-[side=top]:-bottom-[6px] data-[side=top]:rotate-180",
        "data-[side=left]:-right-[9px] data-[side=left]:rotate-90",
        "data-[side=right]:-left-[9px] data-[side=right]:-rotate-90",
      )}
    >
      <div className="absolute bottom-0 left-1/2 size-[calc(0.375rem*1.4142)] -translate-x-1/2 translate-y-1/2 rotate-45 rounded-tl-[3px] border border-edge-float bg-overlay" />
    </TooltipPrimitive.Arrow>
  )
}

/** Positions the popup with a 2px gap between the arrow and trigger by default. */
function TooltipContent({
  className,
  sideOffset = 8,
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
        className="tooltip-positioner isolate z-50"
      >
        <TooltipPrimitive.Popup
          className={mergeClassName(
            className,
            "relative z-50",
            tooltipPanelClasses(variant),
            tooltipAnimationClasses,
          )}
          {...props}
        >
          <TooltipArrow />
          {children}
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  )
}

interface TooltipPayload {
  content: ReactNode
  variant: TooltipVariant
  side: TooltipPrimitive.Positioner.Props["side"]
  align: TooltipPrimitive.Positioner.Props["align"]
  className?: string
}

const tooltipHandle = TooltipPrimitive.createHandle<TooltipPayload>()

/** Wrap the app once to share the popup and delay across triggers. */
function TooltipProvider({ children, ...props }: TooltipPrimitive.Provider.Props) {
  return (
    <TooltipPrimitive.Provider {...props}>
      {children}

      <TooltipRoot handle={tooltipHandle} disableHoverablePopup>
        {({ payload }) => (
          <TooltipContent
            side={payload?.side}
            align={payload?.align}
            variant={payload?.variant ?? "default"}
            className={payload?.className}
          >
            {payload?.content}
          </TooltipContent>
        )}
      </TooltipRoot>
    </TooltipPrimitive.Provider>
  )
}

interface TooltipProps extends Pick<TooltipPrimitive.Positioner.Props, "side" | "align"> {
  /** Use this identifier with `showTooltip`. The child keeps its own element ID. */
  id?: string
  children: ReactElement
  tooltip: ReactNode
  variant?: TooltipVariant
  /** Applies to the panel, leaving the trigger unchanged. */
  className?: string
}

/** Shows a short explanation on hover or keyboard focus. Use `rich` for labelled figures. */
function Tooltip({
  id,
  children,
  tooltip,
  side,
  align,
  variant = "default",
  className,
}: TooltipProps) {
  if (!tooltip) return children

  return (
    <TooltipTrigger
      id={id}
      handle={tooltipHandle}
      payload={{ content: tooltip, variant, side, align, className }}
      render={children}
    />
  )
}

/** Opens the tooltip by trigger ID, for example on a touch event. */
function showTooltip(triggerId: string) {
  tooltipHandle.open(triggerId)
}

export {
  showTooltip,
  Tooltip,
  TooltipRoot,
  TooltipTrigger,
  TooltipContent,
  TooltipPanel,
  TooltipProvider,
}
