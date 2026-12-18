import type { ComponentProps } from "react"
import { cn } from "../../lib/variants"

interface CollapseProps extends ComponentProps<"div"> {
  open: boolean
}

/** Expands content to its natural height. Closed content stays mounted and becomes inert. */
export function Collapse({ open, className, children, ...props }: CollapseProps) {
  return (
    <div
      inert={!open}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-250 ease-out-expo",
        "motion-reduce:transition-[opacity] motion-reduce:duration-150",
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        className,
      )}
      {...props}
    >
      <div className="-m-px min-h-0 overflow-hidden p-px">{children}</div>
    </div>
  )
}
