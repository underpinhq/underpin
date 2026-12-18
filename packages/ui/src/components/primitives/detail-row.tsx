import { useRender } from "@base-ui/react/use-render"
import { isValidElement, type ReactNode } from "react"
import { descriptionClasses } from "../../lib/classes"
import { slot } from "../../lib/slot"
import { variants, type VariantProps } from "../../lib/variants"

const detailRowVariants = variants({
  slots: {
    root: "",
    label: "",
    value: "",
    below: "",
  },

  variants: {
    density: {
      form: {
        // Use the container width so a narrow dialog stays stacked on a wide screen.
        root: "grid items-start gap-x-8 gap-y-3 py-5 has-disabled:[&_label]:cursor-default @xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]",
        label: "flex min-w-0 flex-col gap-1",
        value: "flex w-full min-w-0 flex-col gap-2 @xl:justify-self-end",
        below: "col-span-full flex min-w-0 flex-col gap-3",
      },
      comfortable: {
        root: "grid items-start gap-x-8 gap-y-1 py-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]",
        label: "text-ink-muted text-sm",
        value: "min-w-0 text-sm",
      },
      compact: {
        root: "flex items-baseline justify-between gap-4 py-2 first:pt-0 last:pb-0",
        label: "shrink-0 text-ink-muted",
        value: "min-w-0 truncate tabular-nums",
      },
    },
  },

  defaultVariants: {
    density: "comfortable",
  },
})

type DetailRowProps = useRender.ComponentProps<"div"> &
  VariantProps<typeof detailRowVariants> & {
    /** Pass a `Label` with `htmlFor` to associate a form control. */
    label: ReactNode
    description?: ReactNode
    valueClassName?: string
    /** Spans both columns below the control in the `form` variant. */
    below?: ReactNode
  }

/**
 * Use `density="form"` for controls. Wrap read-only rows in a `dl` and use `compact` in sidebars.
 */
export function DetailRow({
  density = "comfortable",
  label,
  description,
  valueClassName,
  below,
  className,
  children,
  render,
  ...props
}: DetailRowProps) {
  const styles = detailRowVariants({ density })
  const isForm = density === "form"
  const LabelTag = isForm ? "div" : "dt"
  const ValueTag = isForm ? "div" : "dd"

  return useRender({
    render,
    defaultTagName: "div",
    props: {
      className: styles.root({ className }),
      children: (
        <>
          <LabelTag className={styles.label()}>
            {isForm ? <div className="font-medium text-sm">{label}</div> : label}

            {description &&
              (isValidElement(description) ? (
                slot(description, { className: descriptionClasses })
              ) : (
                <p className={descriptionClasses}>{description}</p>
              ))}
          </LabelTag>

          <ValueTag className={styles.value({ className: valueClassName })}>{children}</ValueTag>

          {isForm && below && <div className={styles.below()}>{below}</div>}
        </>
      ),
      ...props,
    },
  })
}
