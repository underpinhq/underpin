"use client"

import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react"
import { buttonIconSizes } from "../lib/button-icon"
import { CancelIcon, CheckIcon, CopyIcon } from "../lib/icons"
import { cn } from "../lib/variants"
import { Button } from "./button"
import { IconSwap } from "./icon-swap"
import { Tooltip } from "./tooltip"

type CopyStatus = "idle" | "copied" | "failed"

function useClipboard({ timeout = 2000 }: { timeout?: number } = {}) {
  const [status, setStatus] = useState<CopyStatus>("idle")
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const copy = useCallback(
    (value: string) => {
      clearTimeout(timer.current)

      function settle(next: CopyStatus) {
        setStatus(next)
        timer.current = setTimeout(() => setStatus("idle"), timeout)
        return next === "copied"
      }

      // Treat a missing clipboard in an insecure context like a rejected write.
      const write =
        navigator.clipboard?.writeText(value) ?? Promise.reject(new Error("No clipboard"))

      return write.then(
        () => settle("copied"),
        () => settle("failed"),
      )
    },
    [timeout],
  )

  useEffect(() => () => clearTimeout(timer.current), [])

  return { status, copy }
}

const COPY_STATUSES: CopyStatus[] = ["idle", "copied", "failed"]

const copyLayer =
  "col-start-1 row-start-1 inline-flex items-center gap-[inherit] transition-opacity duration-150 ease-out"

interface CopyLabelProps {
  status: CopyStatus
  icons: Record<CopyStatus, ReactNode>
  labels: Record<CopyStatus, ReactNode>
}

// Stack the labels so the widest one sets the button width in every state.
function CopyLabel({ status, icons, labels }: CopyLabelProps) {
  return (
    <span className="grid justify-items-center gap-[inherit]">
      {COPY_STATUSES.map(key => (
        <span
          key={key}
          aria-hidden={key !== status}
          className={cn(copyLayer, key === status ? "opacity-100" : "opacity-0")}
        >
          <span className="shrink-0">{icons[key]}</span>
          {labels[key]}
        </span>
      ))}
    </span>
  )
}

interface CopyButtonProps extends Omit<
  ComponentProps<typeof Button>,
  "prefix" | "onClick" | "children"
> {
  value: string
  /** Omit for an icon button with a tooltip. */
  label?: ReactNode
  /** Defaults to “Copied”. */
  copiedLabel?: ReactNode
  /** Defaults to “Copy failed”. */
  failedLabel?: ReactNode
  tooltip?: ReactNode
  /** Runs after a successful copy. */
  onCopy?: () => void
  /** Use to offer a manual fallback if the browser blocks copying. */
  onCopyError?: () => void
}

/** Copies text to the clipboard and shows the result for two seconds. */
export function CopyButton({
  value,
  size = "sm",
  label,
  copiedLabel = "Copied",
  failedLabel = "Copy failed",
  tooltip = label ? undefined : "Copy to clipboard",
  onCopy,
  onCopyError,
  className,
  ...props
}: CopyButtonProps) {
  const clipboard = useClipboard({ timeout: 2000 })
  const outcomes = { copied: copiedLabel, failed: failedLabel }
  const outcome = clipboard.status === "idle" ? undefined : outcomes[clipboard.status]
  const iconSize = buttonIconSizes[size]
  const icons = {
    idle: <CopyIcon className={iconSize} />,
    copied: <CheckIcon className={cn(iconSize, "text-success-ink")} />,
    failed: <CancelIcon className={cn(iconSize, "text-danger-ink")} />,
  }

  return (
    <>
      <Tooltip tooltip={tooltip && (outcome ?? tooltip)}>
        <Button
          type="button"
          variant="secondary"
          size={size}
          aria-label={label ? undefined : "Copy to clipboard"}
          prefix={!label && <IconSwap value={clipboard.status} marks={icons} />}
          onClick={() => {
            void clipboard.copy(value).then(copied => {
              if (copied) onCopy?.()
              else onCopyError?.()
            })
          }}
          className={cn(!label && "pointer-coarse:size-10", className)}
          {...props}
        >
          {label && (
            <CopyLabel
              status={clipboard.status}
              icons={icons}
              labels={{ idle: label, ...outcomes }}
            />
          )}
        </Button>
      </Tooltip>

      {/* Announce the outcome even if the tooltip has closed. */}
      <output className="sr-only">{outcome}</output>
    </>
  )
}
