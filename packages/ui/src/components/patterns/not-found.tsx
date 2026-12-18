import type { ReactNode } from "react"
import { Card } from "../primitives/card"
import { EmptyState } from "../primitives/empty-state"

export interface NotFoundProps {
  icon?: ReactNode
  title?: ReactNode
  description?: ReactNode
  /** A link back to a known page, such as the dashboard. */
  action?: ReactNode
  className?: string
}

/** Shows a missing page or record with an optional recovery action. */
export function NotFound({
  icon,
  title = "Page not found",
  description,
  action,
  className,
}: NotFoundProps) {
  return (
    <Card className={className}>
      <EmptyState icon={icon} title={title} description={description} action={action} />
    </Card>
  )
}
