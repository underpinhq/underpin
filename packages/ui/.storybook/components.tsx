import type { ComponentProps } from "react"

/**
 * A plain link for a component's `render` slot. A bare `<a />` there fails the lint rule that
 * every link has a label, since its text comes from the component that renders it.
 */
export function StoryLink(props: ComponentProps<"a">) {
  return <a {...props} />
}
