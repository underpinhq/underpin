"use client"

import { type ReactNode, useState } from "react"
import { ConfirmDialog, type ConfirmDialogProps } from "../composites/confirm-dialog"
import { ErrorState } from "../composites/error-state"
import { Button } from "../primitives/button"
import { DetailRow } from "../primitives/detail-row"
import { DisabledReason } from "../primitives/disabled-reason"

export interface DangerRowProps extends Pick<
  ConfirmDialogProps,
  | "open"
  | "onOpenChange"
  | "confirm"
  | "isPending"
  | "onConfirm"
  | "onError"
  | "cancelLabel"
  | "irreversibleLabel"
  | "formatConfirmTextLabel"
  | "formatConfirmTextReason"
> {
  label: ReactNode
  description: ReactNode
  /** Opens the confirmation dialog. */
  trigger: ReactNode
  /** Disables the action and explains why. */
  disabledReason?: string
  /** Disables the action until its prerequisites load. */
  isLoading?: boolean
  /** Replaces the action with a retry button when loading fails. */
  onRetry?: () => void
  /** Shown beside the retry button. */
  errorTitle?: ReactNode
  retryLabel?: ReactNode
  /** Ask a specific question, such as “Delete Acme?” */
  title: ReactNode
  /** Describes the consequences in the confirmation dialog. */
  confirmDescription: ReactNode
  /** Label for the button that confirms the action. */
  action: ReactNode
}

/**
 * Asks for confirmation before running a destructive action. Pass `confirm={{ text }}` to require
 * typing a name.
 */
export function DangerRow({
  label,
  description,
  trigger,
  disabledReason,
  isLoading = false,
  onRetry,
  errorTitle,
  retryLabel,
  title,
  confirmDescription,
  action,
  open,
  onOpenChange,
  ...dialogProps
}: DangerRowProps) {
  const [ownOpen, setOwnOpen] = useState(false)
  const isOpen = open ?? ownOpen

  function setOpen(next: boolean) {
    if (open === undefined) setOwnOpen(next)
    onOpenChange?.(next)
  }

  return (
    <DetailRow
      density="form"
      label={label}
      description={description}
      valueClassName="items-start @xl:items-end"
    >
      {onRetry ? (
        <ErrorState title={errorTitle} retryLabel={retryLabel} onRetry={onRetry} />
      ) : (
        <DisabledReason reason={disabledReason}>
          <Button
            variant="secondary"
            tone="danger"
            disabled={isLoading || !!disabledReason}
            onClick={() => setOpen(true)}
          >
            {trigger}
          </Button>
        </DisabledReason>
      )}

      <ConfirmDialog
        open={isOpen}
        title={title}
        description={confirmDescription}
        action={action}
        onOpenChange={setOpen}
        {...dialogProps}
      />
    </DetailRow>
  )
}
