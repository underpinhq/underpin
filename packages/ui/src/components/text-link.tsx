import { useRender } from "@base-ui/react/use-render"
import { variants, type VariantProps } from "../lib/variants"

const textLinkVariants = variants({
  // Underlined in every tone, because a link inside a sentence has no shape of its own to mark
  // it: colour alone fails for a reader who cannot separate the two hues. The offset keeps the
  // rule clear of the descenders.
  base: "underline underline-offset-2 hover:text-ink",

  variants: {
    tone: {
      brand: "text-brand-ink",
      // Takes the sentence's colour, for fine print where a brand-coloured link would shout.
      muted: "",
    },
  },

  defaultVariants: {
    tone: "brand",
  },
})

export interface TextLinkProps
  extends useRender.ComponentProps<"a">, VariantProps<typeof textLinkVariants> {}

/**
 * A link inside running text: a sentence in a description, a callout or an empty state. It
 * sets colour and underline and nothing else, so it wraps with the words around it and reads
 * at their size. A standalone control beside prose is `InlineAction` or `Button` instead.
 */
function TextLink({ className, tone, render, ...props }: TextLinkProps) {
  return useRender({
    render,
    defaultTagName: "a",
    props: { className: textLinkVariants({ tone, className }), ...props },
  })
}

export { TextLink }
