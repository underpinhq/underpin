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

/** Where a copy stands: nothing to show, or the outcome of the last one for a moment. */
type CopyStatus = "idle" | "copied" | "failed"

/**
 * Copies text to the clipboard and shows how it went for `timeout` ms, then goes back to idle.
 * Resolves to whether the copy took. A tiny local stand-in for `@mantine/hooks`'
 * `useClipboard`, so the package carries no extra hook dependency.
 */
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

      // Optional chaining, not a bare call: `navigator.clipboard` is undefined outside a
      // secure context (LAN dev over plain http, an old WebView, a sandboxed iframe), and
      // dereferencing it throws synchronously out of the click handler and into the nearest
      // error boundary. A missing clipboard is a failed copy like any other.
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

/** One state's icon and label, laid over the others in the same grid cell. */
const copyLayer =
  "col-start-1 row-start-1 inline-flex items-center gap-[inherit] transition-opacity duration-150 ease-out"

interface CopyLabelProps {
  status: CopyStatus
  icons: Record<CopyStatus, ReactNode>
  labels: Record<CopyStatus, ReactNode>
}

/**
 * Each state's icon and label stacked, so the button is as wide as the widest of them in every
 * state and never resizes under the pointer that just clicked it. The icon travels with its
 * label and the pair is centred in that width, so "Copy" sits beside its icon rather than at the
 * start of a cell sized for "Copy failed", in a stretched button too. The layers not on show keep
 * their space rather than unmounting, which is also what lets the swap cross-fade. The gap is the
 * button's own, inherited through the grid.
 */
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
  /**
   * Visible label. Left out, the button is icon-only with a tooltip.
   */
  label?: ReactNode
  /**
   * What the label reads while the copied state is showing.
   */
  copiedLabel?: ReactNode
  /**
   * What the label reads when the browser refused the copy.
   */
  failedLabel?: ReactNode
  tooltip?: ReactNode
  /** Runs once the value is on the clipboard, e.g. to say where to paste it. */
  onCopy?: () => void
  /** Runs when the browser refuses the copy, e.g. to select the text for a copy by hand. */
  onCopyError?: () => void
}

/**
 * Copies `value` to the clipboard and swaps its icon to a check for a couple of seconds, or to a
 * cross with "Copy failed" when the browser refuses. Owns the tooltip so the outcome survives the
 * tooltip closing on click.
 */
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

      {/* The icon and label swap only visually; this announces the outcome. */}
      <output className="sr-only">{outcome}</output>
    </>
  )
}
