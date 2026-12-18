import type { ComponentProps } from "react"
import { variants, type VariantProps } from "../../lib/variants"

const pageVariants = variants({
  base: "flex w-full flex-col gap-5",

  variants: {
    width: {
      narrow: "mx-auto max-w-3xl",
    },
  },
})

interface PageProps extends ComponentProps<"div">, VariantProps<typeof pageVariants> {}

/**
 * Spaces the page header and content sections. Use `width="narrow"` to centre single-column forms.
 */
export function Page({ className, width, ...props }: PageProps) {
  return <div className={pageVariants({ width, className })} {...props} />
}
