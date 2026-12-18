import type { ReactNode } from "react"
import { cn } from "../../lib/variants"
import { CopyInput } from "../composites/copy-input"
import { DialogBody, DialogClose, DialogFooter, DialogHeader } from "../primitives/dialog"

export interface CopySecretProps {
  title: ReactNode
  description?: ReactNode
  /** Accessible name for the field, such as “API key”. */
  label: string
  value: string
  /** Instructions or a warning below the field. */
  children?: ReactNode
  /** Animate only when replacing a form in an open dialog. */
  replacing?: boolean
  doneLabel?: ReactNode
  /** Accessible name and tooltip for the button. */
  copyLabel?: string
  copiedLabel?: ReactNode
  failedLabel?: ReactNode
  onCopied?: () => void
}

const REPLACE_CLASSES = "animate-in fade-in-0 slide-in-from-bottom-1 duration-200 ease-out-expo"

/** Lets users copy a secret shown only once, such as a new API key. Place inside `DialogContent`. */
export function CopySecret({
  title,
  description,
  label,
  value,
  children,
  replacing,
  doneLabel = "Done",
  copyLabel,
  copiedLabel,
  failedLabel,
  onCopied,
}: CopySecretProps) {
  return (
    <>
      <DialogBody className={cn(replacing && REPLACE_CLASSES)}>
        <DialogHeader title={title} description={description} />
        <CopyInput
          value={value}
          aria-label={label}
          copyLabel={copyLabel}
          copiedLabel={copiedLabel}
          failedLabel={failedLabel}
          className="font-mono text-xs"
          onCopied={onCopied}
        />
        {children}
      </DialogBody>

      <DialogFooter className={cn(replacing && REPLACE_CLASSES)}>
        <DialogClose variant="primary">{doneLabel}</DialogClose>
      </DialogFooter>
    </>
  )
}
