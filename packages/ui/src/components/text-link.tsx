import { useRender } from "@base-ui/react/use-render"
import { variants } from "../lib/variants"

const textLinkVariants = variants({
  // Underlined and in the brand colour, because a link inside a sentence has no shape of its
  // own to mark it: colour alone fails for a reader who cannot separate the two hues. The
  // offset keeps the rule clear of the descenders.
  base: "text-brand-foreground underline underline-offset-2 hover:text-foreground",
})

export type TextLinkProps = useRender.ComponentProps<"a">

/**
 * A link inside running text: a sentence in a description, a callout or an empty state. It
 * sets colour and underline and nothing else, so it wraps with the words around it and reads
 * at their size. A standalone control beside prose is `InlineAction` or `Button` instead.
 */
function TextLink({ className, render, ...props }: TextLinkProps) {
  return useRender({
    render,
    defaultTagName: "a",
    props: { className: textLinkVariants({ className }), ...props },
  })
}

export { TextLink }
