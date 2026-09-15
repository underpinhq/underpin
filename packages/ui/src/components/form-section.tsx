import { useRender } from "@base-ui/react/use-render"
import type { ReactNode } from "react"
import { cn } from "../lib/variants"
import { SectionHeader } from "./section-header"

type FormSectionProps = Omit<useRender.ComponentProps<"section">, "title"> & {
  id?: string
  /**
   * Optional heading. Leave it out inside the settings dialog, whose header owns the title.
   */
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  /**
   * Right-aligned actions after the rows, e.g. a save button. Rendered as the last row.
   */
  footer?: ReactNode
}

/**
 * A block of settings: one padded container whose children (optional heading, the rows,
 * optional footer) stack with hairlines between them. Renders as a `<form>` via `render`
 * when the rows are fields, so the form is the only wrapper.
 */
export function FormSection({
  id,
  title,
  description,
  actions,
  footer,
  className,
  children,
  render,
  ...props
}: FormSectionProps) {
  return useRender({
    render,
    defaultTagName: "section",
    props: {
      id,
      // The container its rows lay themselves out against (see DetailRow's `form` density).
      className: cn("@container flex flex-col divide-y px-4 sm:px-5 md:px-6", className),
      children: (
        <>
          {(title || actions) && (
            <SectionHeader
              size="panel"
              // Two columns from the same container width the rows split at: the description
              // wraps inside its own column and the action stays at the end of the title line,
              // rather than dropping under a long description on a wide panel.
              className="py-4 @xl:flex-nowrap [&>:last-child]:@xl:shrink-0"
              title={title}
              description={description}
              actions={actions}
            />
          )}

          {children}

          {footer && <div className="flex justify-end py-5">{footer}</div>}
        </>
      ),
      ...props,
    },
  })
}
