"use client"

import type { ReactElement } from "react"
import { Button, type ButtonProps } from "../primitives/button"
import { Tooltip } from "../primitives/tooltip"

export interface RowActionProps extends Pick<
  ButtonProps,
  "onClick" | "tone" | "isPending" | "disabled"
> {
  /** Name both the action and its target, such as “Edit weekly report”. */
  label: string
  tooltip: string
  icon: ReactElement
  /** Disabled and pending actions use a native button so links cannot navigate. */
  render?: ButtonProps["render"]
}

/** A small icon action with a short tooltip and a row-specific accessible name. */
export function RowAction({
  label,
  tooltip,
  icon,
  render,
  disabled,
  isPending,
  ...props
}: RowActionProps) {
  return (
    <Tooltip tooltip={tooltip}>
      <Button
        {...props}
        disabled={disabled}
        isPending={isPending}
        render={disabled || isPending ? undefined : render}
        variant="secondary"
        size="sm"
        aria-label={label}
        prefix={icon}
      />
    </Tooltip>
  )
}
