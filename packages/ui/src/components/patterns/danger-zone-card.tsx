import type { ComponentProps, ReactNode } from "react"
import { FormCard } from "../composites/form-section"

export interface DangerZoneCardProps extends ComponentProps<typeof FormCard> {
  children: ReactNode
}

/** Groups destructive actions in settings. Explain each consequence in its `DangerRow`. */
export function DangerZoneCard({ title = "Danger zone", ...props }: DangerZoneCardProps) {
  return <FormCard title={title} {...props} />
}
