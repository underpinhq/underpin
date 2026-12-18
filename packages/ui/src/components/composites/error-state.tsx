import type { ReactNode } from "react"
import { RefreshIcon } from "../../lib/icons"
import { cn } from "../../lib/variants"
import { Button } from "../primitives/button"
import { EmptyState } from "../primitives/empty-state"
import { Heading } from "../primitives/heading"
import { TableMessage } from "./table"

const LOAD_ERROR_TITLE = "Couldn’t load this data"
const PAGE_ERROR_TITLE = "Something went wrong"
const RETRY_LABEL = "Try again"

interface RetryButtonProps {
  label: ReactNode
  onRetry: () => void
}

function RetryButton({ label, onRetry }: RetryButtonProps) {
  return (
    <Button variant="secondary" size="sm" prefix={<RefreshIcon />} onClick={onRetry}>
      {label}
    </Button>
  )
}

export interface ErrorStateProps {
  /** Use `inline` for a failed section or `page` for an entire route. */
  variant?: "inline" | "page"
  /** Defaults to "Couldn’t load this data" inline and "Something went wrong" on a page. */
  title?: ReactNode
  /** What happened and what to do next, for the `page` variant. */
  description?: ReactNode
  retryLabel?: ReactNode
  /** Omit to hide the retry button. */
  onRetry?: () => void
  className?: string
}

/**
 * Shows a loading error with an optional retry action. Only the page variant announces an alert so
 * multiple failed sections stay quiet.
 */
export function ErrorState({
  variant = "inline",
  title,
  description,
  retryLabel = RETRY_LABEL,
  onRetry,
  className,
}: ErrorStateProps) {
  const retry = onRetry && <RetryButton label={retryLabel} onRetry={onRetry} />

  if (variant === "page") {
    return (
      <div role="alert" className={cn("flex flex-col items-start gap-3 p-6", className)}>
        <div className="flex flex-col gap-1">
          <Heading size="h5" as="h1">
            {title ?? PAGE_ERROR_TITLE}
          </Heading>
          {description && <p className="text-ink-muted text-sm">{description}</p>}
        </div>
        {retry}
      </div>
    )
  }

  return (
    <EmptyState
      variant="inline"
      title={title ?? LOAD_ERROR_TITLE}
      description={description}
      className={cn("my-auto text-center", className)}
      action={retry}
    />
  )
}

export interface TableErrorStateProps {
  title?: ReactNode
  description?: ReactNode
  retryLabel?: ReactNode
  onRetry: () => void
}

/** Shows a loading error below the table headers. */
export function TableErrorState({
  title = LOAD_ERROR_TITLE,
  description,
  retryLabel = RETRY_LABEL,
  onRetry,
}: TableErrorStateProps) {
  return (
    <TableMessage
      kind="error"
      title={title}
      description={description}
      retryLabel={retryLabel}
      onRetry={onRetry}
    />
  )
}
