import type { ComponentProps, ReactNode } from "react"
import { cn } from "../../lib/variants"
import { CopyButton } from "../composites/copy-button"
import { FormSection } from "../composites/form-section"
import { Card } from "../primitives/card"
import { DetailRow } from "../primitives/detail-row"

export interface FactsCardProps {
  title: ReactNode
  description?: ReactNode
  /** Label and value, in reading order. A null or undefined value reads as a dash. */
  facts?: [string, ReactNode][]
  actions?: ReactNode
}

export interface CopyFactProps {
  value: string
  tooltip?: ReactNode
}

export interface FactListProps extends ComponentProps<"dl"> {
  /** Label and value, in reading order. A null or undefined value reads as a dash. */
  facts: [string, ReactNode][]
  /** Use `plain` outside a card. */
  variant?: "card" | "plain"
}

/** Lists read-only facts in a card or on their own. */
export function FactList({ facts, variant = "card", className, ...rest }: FactListProps) {
  if (variant === "plain") {
    return (
      <dl
        data-variant="plain"
        className={cn(
          "group/facts grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 px-4 pt-1 text-xs md:px-5",
          className,
        )}
        {...rest}
      >
        {facts.map(([label, value], index) => (
          // Labels can repeat, so use the row position.
          // oxlint-disable-next-line react/no-array-index-key
          <div key={index} className="col-span-full grid min-h-6 grid-cols-subgrid items-center">
            <dt className="text-ink-muted">{label}</dt>
            <dd className="flex min-w-0 items-center text-ink-secondary">{value ?? "–"}</dd>
          </div>
        ))}
      </dl>
    )
  }

  return (
    <dl className={cn("py-3 text-xs", className)} {...rest}>
      {facts.map(([label, value], index) => (
        // Labels can repeat, so use the row position.
        // oxlint-disable-next-line react/no-array-index-key
        <DetailRow key={index} density="compact" label={label}>
          {value ?? "–"}
        </DetailRow>
      ))}
    </dl>
  )
}

/** Displays a value in monospace with a copy button. */
export function CopyFact({ value, tooltip }: CopyFactProps) {
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-0.5">
      <span className="truncate font-mono">{value}</span>
      <CopyButton
        value={value}
        tooltip={tooltip}
        variant="ghost"
        size="xs"
        className="-mr-1.5 group-data-[variant=plain]/facts:mr-0"
      />
    </span>
  )
}

/** Groups read-only facts about a record in a sidebar card. */
export function FactsCard({ title, description, facts = [], actions }: FactsCardProps) {
  return (
    <Card>
      <FormSection title={title} description={description} actions={actions}>
        {facts.length > 0 && <FactList facts={facts} />}
      </FormSection>
    </Card>
  )
}
