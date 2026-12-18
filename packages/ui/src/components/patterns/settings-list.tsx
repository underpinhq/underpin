import { Children, type ComponentProps, type ReactNode } from "react"
import { cn } from "../../lib/variants"
import { FormCard } from "../composites/form-section"
import { Skeleton } from "../primitives/skeleton"

export interface SettingsListRowProps {
  leading?: ReactNode
  name: ReactNode
  badges?: ReactNode
  detail?: ReactNode
  actions?: ReactNode
  /** Full-width content below the row, such as a copy field. */
  below?: ReactNode
  className?: string
}

interface SkeletonOptions {
  leading?: boolean
  /** Width classes for the action placeholder, or false to hide it. */
  actions?: string | false
  below?: boolean
}

export interface SettingsListProps extends Pick<
  ComponentProps<typeof FormCard>,
  "title" | "description" | "actions" | "id" | "children" | "aria-label" | "aria-labelledby"
> {
  loading?: boolean
  /** Shown instead of the empty state when the initial load fails. */
  error?: ReactNode
  empty: ReactNode
  skeleton?: SkeletonOptions
}

const placeholders = [
  { name: "w-32", detail: "w-56" },
  { name: "w-24", detail: "w-44" },
  { name: "w-40", detail: "w-52" },
]

/** Shows a named item and its actions. Badges wrap under the name when space runs out. */
export function SettingsListRow({
  leading,
  name,
  badges,
  detail,
  actions,
  below,
  className,
}: SettingsListRowProps) {
  return (
    <div className={cn("flex flex-col gap-3 py-4", className)}>
      <div className="flex items-center gap-3">
        {leading && <div className="shrink-0">{leading}</div>}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <div className="max-w-full truncate font-medium text-sm">{name}</div>
            {badges && (
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">{badges}</div>
            )}
          </div>
          {detail && <div className="truncate text-ink-muted text-xs">{detail}</div>}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      {below}
    </div>
  )
}

function LoadingRows({ leading, actions = "w-7", below }: SkeletonOptions) {
  return placeholders.map(row => (
    <SettingsListRow
      key={row.name}
      leading={leading && <Skeleton className="size-7 rounded-full" />}
      name={<Skeleton className={cn("h-5 max-w-full", row.name)} />}
      detail={<Skeleton className={cn("h-4 max-w-full", row.detail)} />}
      actions={actions && <Skeleton className={cn("h-7", actions)} />}
      below={below && <Skeleton className="h-control" />}
    />
  ))
}

/** Groups settings rows in a card. Existing rows stay visible during refreshes and after a failed refresh. */
export function SettingsList({
  children,
  loading,
  error,
  empty,
  skeleton,
  ...props
}: SettingsListProps) {
  let content = empty
  if (Children.toArray(children).length > 0) content = children
  else if (loading) content = <LoadingRows {...skeleton} />
  else if (error) content = error

  return (
    <FormCard
      {...props}
      aria-busy={loading}
      className={cn("pb-1", !props.title && !props.actions && "pt-1")}
    >
      {content}
    </FormCard>
  )
}
