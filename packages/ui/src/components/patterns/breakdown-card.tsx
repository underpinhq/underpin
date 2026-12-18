import type { ComponentProps, ReactNode } from "react"
import { cn } from "../../lib/variants"
import { Card, CardHeader, CardPanel } from "../primitives/card"

export type BreakdownCardProps = Omit<ComponentProps<typeof Card>, "title"> & {
  title: ReactNode
  description?: ReactNode
  /** Appears beside the title. */
  actions?: ReactNode
  /** View switcher above the card body. */
  tabs?: ReactNode
  /** Use for a total or a link to details. */
  footer?: ReactNode
  /** Removes body padding for content that supplies its own spacing. */
  flush?: boolean
}

/** Groups a dashboard breakdown with its title, controls and optional footer. */
export function BreakdownCard({
  title,
  description,
  actions,
  tabs,
  footer,
  flush,
  children,
  ...props
}: BreakdownCardProps) {
  return (
    <Card {...props}>
      <CardHeader
        size="panel"
        className="flex-nowrap gap-y-0.5 [&>*:first-child]:flex-none"
        title={title}
        description={description}
        actions={actions}
      />

      <CardPanel
        size="none"
        className={cn("flex flex-1 flex-col gap-3 px-(--card-inset) py-3", flush && "p-0")}
      >
        {tabs && <div className={cn("flex", flush && "px-(--card-inset) pt-4")}>{tabs}</div>}
        {children}
      </CardPanel>

      {/* A 20px line keeps the footer 44px tall across views. */}
      {footer && (
        <CardPanel size="none" className="px-(--card-inset) py-3 text-xs/5">
          {footer}
        </CardPanel>
      )}
    </Card>
  )
}
