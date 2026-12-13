import type { ReactNode } from "react"
import { descriptionClasses } from "./classes"

interface ChoiceLabelProps {
  children: ReactNode
  descriptionId: string
  description?: ReactNode
}

/** Keeps the description separate from the accessible name of a checkbox or radio. */
export function ChoiceLabel({ children, descriptionId, description }: ChoiceLabelProps) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {children}
      {description && (
        <span id={descriptionId} className={descriptionClasses}>
          {description}
        </span>
      )}
    </span>
  )
}
