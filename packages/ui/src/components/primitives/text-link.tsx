import { useRender } from "@base-ui/react/use-render"
import { variants, type VariantProps } from "../../lib/variants"

const textLinkVariants = variants({
  // Keep the underline in every tone so colour alone never identifies the link.
  base: "underline decoration-1 underline-offset-3 decoration-current/40 transition-[text-decoration-color] duration-150 ease-out hover:decoration-current",

  variants: {
    tone: {
      brand: "text-brand-ink",
      muted: "",
    },
  },

  defaultVariants: {
    tone: "brand",
  },
})

export interface TextLinkProps
  extends useRender.ComponentProps<"a">, VariantProps<typeof textLinkVariants> {}

/** An underlined link that wraps with the surrounding text and inherits its size. */
function TextLink({ className, tone, render, ...props }: TextLinkProps) {
  return useRender({
    render,
    defaultTagName: "a",
    props: { className: textLinkVariants({ tone, className }), ...props },
  })
}

export { TextLink }
