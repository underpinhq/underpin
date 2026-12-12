import type { ComponentProps, ReactNode } from "react"
import { Card } from "./card"
import { FormSection } from "./form-section"

export interface DangerZoneCardProps extends ComponentProps<typeof FormSection> {
  children: ReactNode
}

/** Groups destructive actions in settings. Explain each consequence in its `DangerRow`. */
export function DangerZoneCard({ title = "Danger zone", children, ...props }: DangerZoneCardProps) {
  return (
    <Card>
      <FormSection title={title} {...props}>
        {children}
      </FormSection>
    </Card>
  )
}
