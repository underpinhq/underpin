import { mergeProps } from "@base-ui/react/merge-props"
import { cloneElement, type ComponentProps, type ReactElement, type ReactNode } from "react"
import { eyebrowClasses } from "../../lib/classes"
import type { Tone } from "../../lib/tone"
import { cn, variants } from "../../lib/variants"
import { Button } from "../primitives/button"
import { Ping } from "../primitives/ping"

/** Groups sidebar links. Use `aria-label` to distinguish multiple navigation regions. */
export function Nav({ className, ...props }: ComponentProps<"nav">) {
  return <nav className={cn("flex flex-col gap-0.5 px-3 py-2", className)} {...props} />
}

/** Labels a group of navigation links. */
export function NavLabel({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("px-2 pt-1.5 pb-1", eyebrowClasses, className)} {...props} />
}

/** Separates groups across the full width of the sidebar. */
export function NavSeparator({ className, ...props }: ComponentProps<"hr">) {
  return <hr className={cn("border-t", className)} {...props} />
}

// Reset Button's icon offsets to align labels 32px from the edge for both 16px and 20px icons.
const navAffixClasses = "[&>*:first-child]:ml-0 [&>*:last-child]:mr-0"

/** Styles a ghost button as a navigation link or a menu trigger. */
export const navItem = variants({
  base: ["w-full justify-start", navAffixClasses],

  variants: {
    variant: {
      link: [
        "h-8 pointer-coarse:h-9 border border-transparent text-ink-muted hover:text-ink",
        "text-control",
        "gap-2 px-1.75 [&>svg]:size-4 [&>svg]:shrink-0",
        // The active selector must outrank the ghost button's hover style.
        "aria-[current=page]:border-edge-strong aria-[current=page]:bg-surface aria-[current=page]:font-medium aria-[current=page]:text-ink aria-[current=page]:shadow-resting",
        "aria-[current=page]:hover:not-aria-disabled:bg-surface",
      ],
      outline: "h-control py-0 bg-surface gap-1.5 pl-1.25 pr-1.75",
      flat: "h-8 gap-1.5 pl-1.5 pr-2",
    },
  },

  defaultVariants: {
    variant: "link",
  },
})

export interface NavLinkProps extends Omit<ComponentProps<"a">, "prefix"> {
  /** Pass a router link to replace the default anchor. */
  render?: ReactElement<ComponentProps<"a">>

  /** Sets `aria-current="page"` for links that do not set it automatically. */
  active?: boolean

  icon?: ReactNode

  /** The count joins the link's accessible name. Include context when a number alone is unclear. */
  count?: ReactNode

  /** Status dot before the optional count. */
  dot?: Tone

  /** Pulses the dot for a live status. */
  pulse?: boolean
}

/** Links to a destination and highlights the current page using `aria-current`. */
export function NavLink({
  active,
  icon,
  count,
  dot,
  pulse,
  render,
  className,
  children,
  ...anchorProps
}: NavLinkProps) {
  const props = active ? { ...anchorProps, "aria-current": "page" as const } : anchorProps
  const hasEnd = count !== undefined || dot !== undefined

  return (
    <Button
      variant="ghost"
      size="sm"
      prefix={icon}
      suffix={
        hasEnd && (
          <span className="ml-auto flex items-center gap-1.5">
            {dot && <Ping tone={dot} pulse={pulse} size="sm" />}
            {count !== undefined && (
              <span className="font-medium text-2xs text-ink-muted tabular-nums">{count}</span>
            )}
          </span>
        )
      }
      className={navItem({ className })}
      // Preserve the link's handlers and classes when applying the row props.
      render={
        render ? cloneElement(render, mergeProps<"a">(props, render.props)) : <a {...props} />
      }
    >
      {children}
    </Button>
  )
}
