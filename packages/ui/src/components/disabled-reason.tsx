"use client"

import type { ReactElement } from "react"
import { cn } from "../lib/variants"
import { Tooltip } from "./tooltip"

interface DisabledReasonProps {
  /** Why the control is disabled; absent when it works. */
  reason?: string
  /** Classes for the wrapper, e.g. `rounded-full` around a control with round corners. */
  className?: string
  children: ReactElement
}

/**
 * Keeps a disabled control in place with the reason above it on hover and focus. A disabled
 * button takes neither, so a focusable wrapper carries the tooltip for it. The control takes
 * the wrapper's corners, so a member of a `ButtonGroup` still squares off where it joins.
 */
export function DisabledReason({ reason, className, children }: DisabledReasonProps) {
  if (!reason) return children

  return (
    <Tooltip tooltip={reason} side="top">
      <span
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the reason must reach the keyboard too
        tabIndex={0}
        className={cn("inline-flex rounded-md [&>*]:flex-1 [&>*]:rounded-[inherit]", className)}
      >
        {children}
      </span>
    </Tooltip>
  )
}

interface MenuReasonProps {
  /** Why the row is disabled; absent when it works. */
  reason?: string
  children: ReactElement
}

/**
 * The reason above a disabled row of any menu. The row takes no pointer while disabled, so a
 * plain wrapper carries the tooltip.
 */
export function MenuReason({ reason, children }: MenuReasonProps) {
  if (!reason) return children

  return (
    <Tooltip tooltip={reason} side="top">
      <div>{children}</div>
    </Tooltip>
  )
}
