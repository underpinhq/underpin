"use client"

import {
  cloneElement,
  type ComponentProps,
  type PointerEvent,
  type ReactElement,
  type SyntheticEvent,
  useId,
} from "react"
import { formatIdList } from "../../lib/aria"
import { showTooltip, Tooltip } from "./tooltip"

type BaseUIEvent = SyntheticEvent & { preventBaseUIHandler?: () => void }

// Base UI can open a menu on mousedown or arrow keys before a click.
function stopBaseUI(event: BaseUIEvent) {
  event.preventBaseUIHandler?.()
}

/**
 * Connects a control's tooltip and hidden reason while preserving existing `aria-describedby` IDs.
 */
export function useDisabledReason(reason: string | undefined, describedBy?: string) {
  const id = useId()
  const triggerId = `${id}-trigger`

  function onPointerUp(event: PointerEvent) {
    if (reason && event.pointerType !== "mouse") showTooltip(triggerId)
  }

  return {
    triggerId,
    describedBy: formatIdList(describedBy, !!reason && id),
    onPointerUp,
    reasonText: reason && (
      <span id={id} hidden>
        {reason}
      </span>
    ),
  }
}

interface DisabledReasonProps {
  /** Omit to leave the control enabled. */
  reason?: string
  side?: ComponentProps<typeof Tooltip>["side"]
  children: ReactElement<{ "aria-describedby"?: string }>
}

/**
 * Keeps a disabled control focusable and explains why on hover, focus or tap. Set `readOnly` on
 * text fields to prevent edits.
 */
export function DisabledReason({ reason, side = "top", children }: DisabledReasonProps) {
  const { triggerId, describedBy, reasonText } = useDisabledReason(
    reason,
    children.props["aria-describedby"],
  )

  if (!reason) return children

  return (
    <>
      <Tooltip id={triggerId} tooltip={reason} side={side}>
        {cloneElement(children, {
          disabled: false,
          "aria-disabled": true,
          "aria-describedby": describedBy,
          onClick: (event: BaseUIEvent) => {
            event.preventDefault()
            stopBaseUI(event)
            showTooltip(triggerId)
          },
          onMouseDown: stopBaseUI,
          onKeyDown: stopBaseUI,
        } as Record<string, unknown>)}
      </Tooltip>

      {reasonText}
    </>
  )
}
