import type { ComponentProps, ReactNode } from "react"
import { cn } from "../lib/variants"
import { Card } from "./card"
import { CopyButton } from "./copy-button"
import { DetailRow } from "./detail-row"
import { FormSection } from "./form-section"

export interface FactsCardProps {
  title: ReactNode
  description?: ReactNode
  /** Label and value, in reading order. A null or undefined value reads as a dash. */
  facts?: [string, ReactNode][]
  actions?: ReactNode
}

export interface CopyFactProps {
  value: string
  /** The copy button's tooltip. */
  tooltip?: ReactNode
}

export interface FactListProps extends ComponentProps<"dl"> {
  /** Label and value, in reading order. A null or undefined value reads as a dash. */
  facts: [string, ReactNode][]
  /**
   * `"card"` (the default) for rows inside a card, the label at the start and the value at the
   * end. `"plain"` for rows with no card around them, such as a record's ID, Created and Updated
   * under a detail page's side column: each value right after its label, inset to line up with
   * the content of the cards above.
   */
  variant?: "card" | "plain"
}

/** Label and value rows: inside a `FactsCard`, or with `variant="plain"` on their own. */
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
          // Facts are positional, and two may share a label, so the label cannot be the key.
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
        // Facts are positional, and two may share a label, so the label cannot be the key.
        // oxlint-disable-next-line react/no-array-index-key
        <DetailRow key={index} density="compact" label={label}>
          {value ?? "–"}
        </DetailRow>
      ))}
    </dl>
  )
}

/**
 * A machine value in a fact list, in mono, with its copy button. In a card the button hangs into
 * the row's end; in a plain list it follows the value, which truncates first.
 */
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

/**
 * A card of read-only facts about one record, for a detail page's side column: compact label
 * and value rows.
 */
export function FactsCard({ title, description, facts = [], actions }: FactsCardProps) {
  return (
    <Card>
      <FormSection title={title} description={description} actions={actions}>
        {facts.length > 0 && <FactList facts={facts} />}
      </FormSection>
    </Card>
  )
}
