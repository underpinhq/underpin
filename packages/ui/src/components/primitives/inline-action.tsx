import { useRender } from "@base-ui/react/use-render"
import { variants, type VariantProps } from "../../lib/variants"

const inlineActionVariants = variants({
  base: "flex w-fit items-center gap-1.5 font-medium text-ink-muted hover:text-ink",

  variants: {
    /**
     * Expands the touch area into surrounding padding. Leave off when adjacent controls are close.
     */
    touchTarget: {
      true: "pointer-coarse:-my-2.5 pointer-coarse:py-2.5",
    },
  },
})

export type InlineActionProps = useRender.ComponentProps<"button"> &
  VariantProps<typeof inlineActionVariants>

/** Renders a text-sized action in a footer or breadcrumb. Pass `render` for a link or trigger. */
function InlineAction({ className, render, touchTarget, ...props }: InlineActionProps) {
  return useRender({
    render,
    defaultTagName: "button",
    props: {
      className: inlineActionVariants({ touchTarget, className }),
      ...(!render && { type: "button" as const }),
      ...props,
    },
  })
}

export { InlineAction }
