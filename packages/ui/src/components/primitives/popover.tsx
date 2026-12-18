"use client"

import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import {
  POPUP_SIDE_OFFSET,
  popoverAnimationClasses,
  popupBackdropClasses,
  popupSurfaceClasses,
} from "../../lib/classes"
import { mergeClassName } from "../../lib/merge-class-name"

/** Opens a panel beside its trigger for related controls or details. */
const Popover = PopoverPrimitive.Root
const PopoverTrigger = PopoverPrimitive.Trigger

/** Positions the panel at a custom anchor or the trigger. Long content scrolls. */
function PopoverContent({
  className,
  align = "center",
  side,
  sideOffset = POPUP_SIDE_OFFSET,
  anchor,
  collisionAvoidance,
  ...props
}: PopoverPrimitive.Popup.Props &
  Pick<
    PopoverPrimitive.Positioner.Props,
    "align" | "side" | "sideOffset" | "anchor" | "collisionAvoidance"
  >) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Backdrop className={popupBackdropClasses} />
      <PopoverPrimitive.Positioner
        align={align}
        side={side}
        sideOffset={sideOffset}
        anchor={anchor}
        collisionAvoidance={collisionAvoidance}
        collisionPadding={12}
        className="isolate z-50"
      >
        <PopoverPrimitive.Popup
          className={mergeClassName(
            className,
            popupSurfaceClasses,
            "min-w-[min(18rem,var(--available-width))] w-(--anchor-width) max-w-(--available-width) max-h-(--available-height) overflow-y-auto overscroll-contain p-4 outline-hidden",
            popoverAnimationClasses,
          )}
          {...props}
        />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  )
}

export { Popover, PopoverContent, PopoverTrigger }
