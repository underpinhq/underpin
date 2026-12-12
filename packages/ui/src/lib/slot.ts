import { mergeProps } from "@base-ui/react"
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react"

/** Merges handlers, classes and styles without a wrapper. Leaves non-elements unchanged. */
export function slot(element: ReactNode, props: Record<string, unknown>): ReactNode {
  if (!isValidElement(element)) {
    return element
  }

  const target = element as ReactElement<Record<string, unknown>>

  return cloneElement(target, mergeProps(props, target.props))
}
