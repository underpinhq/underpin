import { useRender } from "@base-ui/react/use-render"
import { cn } from "../../lib/variants"

/**
 * Size the loading placeholder with `className`. It stays hidden from screen readers, so mark the
 * loading container with `aria-busy`.
 */
export function Skeleton({ className, render, ...props }: useRender.ComponentProps<"div">) {
  return useRender({
    render,
    defaultTagName: "div",
    props: {
      "aria-hidden": true,
      className: cn("animate-pulse rounded-md bg-fill motion-reduce:animate-none", className),
      ...props,
    },
  })
}
