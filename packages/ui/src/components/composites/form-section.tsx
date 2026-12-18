import { useRender } from "@base-ui/react/use-render"
import type { ReactNode } from "react"
import { cn } from "../../lib/variants"
import { Card } from "../primitives/card"
import { SectionHeader } from "../primitives/section-header"

type FormSectionProps = Omit<useRender.ComponentProps<"section">, "title"> & {
  id?: string
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  /** Actions below the rows, such as a save button. */
  footer?: ReactNode
}

/** Groups settings rows under an optional heading. Pass a form to `render` to submit the section. */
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
      // Rows use the section width to choose their layout.
      className: cn(
        "@container flex flex-col divide-y px-4 md:px-5",
        footer && "[&>:nth-last-child(2)]:border-b-0",
        className,
      ),
      children: (
        <>
          {/* Treat false and empty strings as missing slots. */}
          {/* oxlint-disable-next-line typescript/prefer-nullish-coalescing */}
          {(title || actions) && (
            <SectionHeader
              size="panel"
              // Match the rows' breakpoint so actions stay aligned when descriptions wrap.
              className={cn(
                "-mx-4 w-auto px-4 py-4 md:-mx-5 md:px-5 @xl:flex-nowrap",
                actions && "[&>:last-child]:@xl:shrink-0",
              )}
              title={title}
              description={description}
              actions={actions}
            />
          )}

          {children}

          {footer && (
            <div className="-mx-4 flex flex-wrap items-center justify-end gap-2 border-t bg-canvas px-4 py-4 md:-mx-5 md:px-5">
              {footer}
            </div>
          )}
        </>
      ),
      ...props,
    },
  })
}

/** Wraps a settings section in a card. Pass `render` to change the section into a form. */
export function FormCard(props: FormSectionProps) {
  return (
    <Card>
      <FormSection {...props} />
    </Card>
  )
}
