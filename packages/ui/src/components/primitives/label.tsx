"use client"

import type { ComponentProps } from "react"
import { variants, type VariantProps } from "../../lib/variants"

const labelVariants = variants({
  base: "self-start text-sm font-medium text-ink [&[for]]:cursor-pointer",

  variants: {
    isRequired: {
      // Empty alternative text keeps screen readers from announcing the asterisk.
      true: "after:ml-0.5 after:text-danger-ink after:content-['*'_/_'']",
    },
  },
})

type LabelProps = ComponentProps<"label"> & VariantProps<typeof labelVariants>

/**
 * Connect a label to a control with `htmlFor`. Set `isRequired` for the asterisk and `required`
 * on the control for validation.
 */
function Label({ className, isRequired, ...props }: LabelProps) {
  // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- Callers supply htmlFor.
  return <label className={labelVariants({ isRequired, className })} {...props} />
}

export { Label }
