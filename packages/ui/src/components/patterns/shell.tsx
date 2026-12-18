"use client"

import { mergeProps } from "@base-ui/react/merge-props"
import {
  type ComponentProps,
  cloneElement,
  Fragment,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useState,
} from "react"
import { ChevronLeftIcon, SearchIcon, SidebarIcon } from "../../lib/icons"
import { FROM_LG, useMediaQuery } from "../../lib/media"
import { formatAriaKeys, useIsMac } from "../../lib/shortcuts"
import { cn } from "../../lib/variants"
import { Nav, NavLabel, NavSeparator } from "../composites/nav"
import { Button, buttonVariants } from "../primitives/button"
import { SideDrawer } from "../primitives/dialog"
import { inputVariants } from "../primitives/input"
import { ShortcutKeys } from "../primitives/shortcut-keys"
import { Skeleton } from "../primitives/skeleton"

// Keep the drawer offset in sync with the phone header height.
const HEADER_HEIGHT = "calc(3rem + env(safe-area-inset-top))"

interface DrawerToggleProps extends ComponentProps<typeof Button> {
  open: boolean
}

function DrawerToggle({ open, ...props }: DrawerToggleProps) {
  return (
    <Button
      variant="ghost"
      aria-label={open ? "Close the menu" : "Open the menu"}
      aria-expanded={open}
      className={cn("-ml-[11px] size-10 shrink-0 p-0", open && "bg-fill text-ink")}
      {...props}
    >
      <span className="flex justify-center">
        <SidebarIcon open={open} className="size-5.5" />
      </span>
    </Button>
  )
}

export interface RailBrandProps extends Omit<ComponentProps<"a">, "children"> {
  /** Use a symbol with `name`, or a wordmark up to 20px high with an accessible name. */
  logo: ReactNode
  name?: ReactNode
  /** Pass a router link or use `href` for a plain link. Omit both for a static brand. */
  render?: ReactElement<ComponentProps<"a">>
  /** A badge or action outside the link and its accessible name. */
  end?: ReactNode
}

/** Shows the product name or wordmark above `RailTop` in the desktop rail. */
export function RailBrand({ logo, name, render, end, className, ...props }: RailBrandProps) {
  const linked = render !== undefined || props.href !== undefined

  // Align the name with row labels and a standalone wordmark with row icons.
  const rowProps = {
    ...props,
    className: cn(
      "flex h-8 min-w-0 items-center gap-1.5 rounded-md font-semibold text-control text-ink",
      name === undefined ? "px-2" : "pr-2 pl-1.5",
      linked && "transition-opacity duration-150 ease-out hover:opacity-80",
      className,
    ),
  }

  const content = (
    <>
      {name === undefined ? (
        logo
      ) : (
        <span aria-hidden className="flex size-5 shrink-0 items-center justify-center">
          {logo}
        </span>
      )}
      {name !== undefined && <span className="truncate">{name}</span>}
    </>
  )

  let row = <div {...(rowProps as ComponentProps<"div">)}>{content}</div>
  if (render) row = cloneElement(render, mergeProps<"a">(rowProps, render.props), content)
  else if (linked) row = <a {...rowProps}>{content}</a>

  return (
    <div className="flex items-center gap-1 px-3 pt-3 [&+hr]:mt-3">
      {row}
      {end && <div className="ml-auto flex shrink-0 items-center">{end}</div>}
    </div>
  )
}

/** Holds the workspace switcher. Give the row an `aria-label` such as “Current workspace”. */
export function RailTop({ className, ...props }: ComponentProps<typeof Nav>) {
  return <Nav className={cn("pt-3 pb-1", className)} {...props} />
}

/** Keeps the user menu above the phone’s home indicator. */
export function RailBottom({ className, ...props }: ComponentProps<typeof Nav>) {
  return (
    <Nav className={cn("pb-[calc(0.75rem+env(safe-area-inset-bottom))]", className)} {...props} />
  )
}

export interface RailSearchProps extends Omit<ComponentProps<"button">, "children"> {
  label: string
  /** Displays a shortcut such as `mod+k`. Register the shortcut separately. */
  keys?: string
  separator?: boolean
}

/** Opens search from a button in the desktop rail. Put the phone trigger in `Shell`’s `header`. */
export function RailSearch({
  label,
  keys,
  separator = false,
  className,
  ...props
}: RailSearchProps) {
  const mac = useIsMac()

  return (
    <>
      {separator && <NavSeparator />}

      <div className="px-3 py-2">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-keyshortcuts={keys && formatAriaKeys(keys, mac)}
          className={inputVariants({
            interactive: true,
            bordered: false,
            className: cn(
              "flex items-center gap-2.25 bg-fill pr-1.5 pl-2 text-left text-ink-muted hover:not-disabled:not-aria-disabled:bg-fill-strong",
              className,
            ),
          })}
          {...props}
        >
          <SearchIcon className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {keys && (
            <span aria-hidden className="contents">
              <ShortcutKeys keys={keys} variant="soft" />
            </span>
          )}
        </button>
      </div>
    </>
  )
}

export interface AreaRailProps {
  label: string
  /**
   * Pass a link to the previous page or home. For `/` in TanStack Router, use exact matching to
   * avoid marking every page as current.
   */
  back: ReactElement<ComponentProps<"a">>
  /**
   * Defaults to “Leave” followed by the lowercased label. Include the visible label for voice
   * control.
   */
  backLabel?: string
  children: ReactNode
}

/**
 * Groups navigation for a section such as Settings. Pass it as `Shell`’s `nav` and omit `top` so
 * the back link replaces the switcher.
 */
export function AreaRail({ label, back, backLabel, children }: AreaRailProps) {
  const props = {
    "aria-label": backLabel ?? `Leave ${label.toLowerCase()}`,
    className:
      "group flex h-9 items-center gap-2.5 rounded-md px-1 font-medium text-base text-ink tracking-micro",
  }

  return (
    <>
      <div className="px-3 pt-3 pb-2">
        {cloneElement(
          back,
          mergeProps<"a">(props, back.props),
          <span className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-fill transition-colors group-hover:bg-fill-strong">
            <ChevronLeftIcon className="size-3.5" strokeWidth={2} />
          </span>,
          label,
        )}
      </div>

      {children}
    </>
  )
}

export interface AreaRailGroupProps extends ComponentProps<"nav"> {
  "aria-label": string

  label?: ReactNode
  /** Set to `false` if the row above already draws a divider. */
  separator?: boolean
}

/** Groups related `NavLink` rows under an optional heading in `AreaRail`. */
export function AreaRailGroup({ label, separator = true, children, ...props }: AreaRailGroupProps) {
  return (
    <>
      {separator && <NavSeparator />}

      <Nav {...props}>
        {label && <NavLabel>{label}</NavLabel>}
        {children}
      </Nav>
    </>
  )
}

export interface AreaRailSkeletonGroup {
  label?: string
  rows: number
}

export interface AreaRailSkeletonProps {
  groups: readonly AreaRailSkeletonGroup[]
}

/** Keeps group headings visible while the navigation rows load. */
export function AreaRailSkeleton({ groups }: AreaRailSkeletonProps) {
  return (
    <>
      <div className="px-3 pt-3 pb-2">
        <Skeleton className="h-9" />
      </div>

      {groups.map(({ label, rows }, index) => (
        // oxlint-disable-next-line react/no-array-index-key -- a skeleton's groups never reorder
        <Fragment key={index}>
          <NavSeparator />

          <Nav aria-hidden>
            {label && <NavLabel>{label}</NavLabel>}
            {Array.from({ length: rows }, (_, row) => (
              <Skeleton key={row} className="h-8 pointer-coarse:h-9" />
            ))}
          </Nav>
        </Fragment>
      ))}
    </>
  )
}

export interface ShellProps {
  /** Desktop only. Put the mobile switcher in `header`. */
  top?: ReactNode
  /** Shared by the desktop rail and the phone drawer. */
  nav: ReactNode
  /** Stays below the scrolling links in both layouts. */
  footer?: ReactNode
  /** Fills the phone bar after the drawer toggle. */
  header?: ReactNode
  headerEnd?: ReactNode
  /** Pass the current URL to close the drawer on navigation outside the drawer. */
  navigationKey?: string
  /** Control the drawer when other actions need to close it. Omit to let `Shell` manage it. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /**
   * Override the scrollable rail’s `view-transition-name` here if a second shell shares the page.
   */
  railBodyClassName?: string
  children: ReactNode
}

/**
 * Shows dashboard navigation in a side rail on wide screens and a drawer on phones. Following a
 * link in the same tab closes the drawer.
 */
export function Shell({
  top,
  nav,
  footer,
  header,
  headerEnd,
  navigationKey,
  open: openProp,
  onOpenChange,
  railBodyClassName,
  children,
}: ShellProps) {
  const [ownOpen, setOwnOpen] = useState(false)
  const open = openProp ?? ownOpen
  const wide = useMediaQuery(FROM_LG)

  function setOpen(next: boolean) {
    if (openProp === undefined) setOwnOpen(next)
    onOpenChange?.(next)
  }

  // Notify the parent after render to avoid updating its state while rendering the drawer.
  const [seen, setSeen] = useState({ navigationKey, wide, closes: 0 })
  if (seen.navigationKey !== navigationKey || seen.wide !== wide) {
    const closes = open && (seen.navigationKey !== navigationKey || wide)
    setSeen({ navigationKey, wide, closes: seen.closes + (closes ? 1 : 0) })
    if (closes) setOwnOpen(false)
  }

  useEffect(() => {
    if (seen.closes > 0) onOpenChange?.(false)
  }, [seen.closes])

  // Portal clicks bubble through React. Only local links that navigate in this tab should close
  // the drawer.
  function closeOnLink(event: MouseEvent<HTMLDivElement>) {
    const target = event.target as Element
    const link = target.closest("a[href]")
    if (!link || !event.currentTarget.contains(link)) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (link.hasAttribute("download")) return
    const linkTarget = link.getAttribute("target")
    if (linkTarget && linkTarget !== "_self") return
    setOpen(false)
  }

  return (
    // Clipping overflow keeps sticky headers pinned to the viewport.
    <div className="flex min-h-dvh max-lg:flex-col lg:overflow-x-clip lg:[--shell-inset-start:calc(var(--spacing)*56)]">
      {/* Override the button’s relative positioning so the hidden link takes no space. */}
      <a
        href="#main"
        className={buttonVariants({
          variant: "secondary",
          className:
            "sr-only absolute focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50",
        })}
      >
        Skip to content
      </a>

      <header className="page-container sticky top-0 z-50 flex h-[calc(3rem+env(safe-area-inset-top))] items-center gap-2 border-b bg-canvas pt-[env(safe-area-inset-top)] lg:hidden">
        <SideDrawer
          open={open && !wide}
          offset={HEADER_HEIGHT}
          label="Menu"
          trigger={<DrawerToggle open={open} />}
          className="w-70"
          onOpenChange={setOpen}
        >
          {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- Enter on a link also fires click */}
          <div className="contents" onClick={closeOnLink}>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
              {nav}
            </div>

            {footer}
          </div>
        </SideDrawer>

        <div className="min-w-0 flex-1">{header}</div>

        {headerEnd}
      </header>

      <aside className="sticky top-0 z-40 hidden h-dvh w-(--shell-inset-start) shrink-0 flex-col border-r bg-canvas lg:flex">
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col overflow-y-auto [view-transition-name:shell-rail]",
            railBodyClassName,
          )}
        >
          {top}
          {nav}
        </div>

        {footer}
      </aside>

      <main id="main" className="page-container min-w-0 flex-1 py-5">
        {children}
      </main>
    </div>
  )
}
