"use client"

import { type ComponentProps, type ReactNode, useImperativeHandle, useRef } from "react"
import { inputAction } from "../../lib/input-action"
import { cn } from "../../lib/variants"
import { Input } from "../primitives/input"
import { CopyButton } from "./copy-button"

interface CopyInputProps extends Omit<ComponentProps<typeof Input>, "value" | "readOnly"> {
  value: string
  /** Display an abbreviated value. Copying the whole field still copies `value`. */
  display?: string
  /** Accessible name and tooltip for the button. */
  copyLabel?: string
  copiedLabel?: ReactNode
  failedLabel?: ReactNode
  onCopied?: () => void
}

/** Shows a read-only value and selects it for manual copying if the copy button fails. */
export function CopyInput({
  ref,
  value,
  display,
  copyLabel = "Copy to clipboard",
  copiedLabel,
  failedLabel,
  onCopied,
  className,
  onFocus,
  onCopy,
  ...props
}: CopyInputProps) {
  const shown = display ?? value
  const action = inputAction[props.size ?? "md"]
  const inputRef = useRef<HTMLInputElement>(null)
  useImperativeHandle(ref, () => inputRef.current as HTMLInputElement)

  return (
    <div className="relative w-full">
      <Input
        ref={inputRef}
        readOnly
        value={shown}
        className={cn(action.padding, className)}
        onFocus={event => {
          event.currentTarget.select()
          onFocus?.(event)
        }}
        onCopy={event => {
          const { selectionStart, selectionEnd } = event.currentTarget

          if (shown !== value && selectionStart === 0 && selectionEnd === shown.length) {
            event.preventDefault()
            event.clipboardData.setData("text/plain", value)
          }

          onCopy?.(event)
        }}
        {...props}
      />

      <CopyButton
        value={value}
        variant="ghost"
        aria-label={copyLabel}
        tooltip={copyLabel}
        copiedLabel={copiedLabel}
        failedLabel={failedLabel}
        size={action.size}
        className={action.className}
        onCopy={onCopied}
        onCopyError={() => {
          inputRef.current?.focus()
          inputRef.current?.select()
        }}
      />
    </div>
  )
}
