"use client"

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Drawer } from "@base-ui/react/drawer"
import {
  type ComponentProps,
  createContext,
  type ReactElement,
  type ReactNode,
  use,
  useState,
} from "react"
import { XIcon } from "../lib/icons"
import { useBelowSm } from "../lib/media"
import { cn, variants, type VariantProps } from "../lib/variants"
import { Button } from "./button"
import {
  SectionHeader,
  SectionHeaderBody,
  SectionHeaderDescription,
  SectionHeaderTitle,
} from "./section-header"

/**
 * Whether this dialog is the phone bottom sheet. Under `sm` the whole thing is a Base UI
 * Drawer instead of a Dialog: same parts, same markup, plus the swipe-down-to-dismiss and
 * rubber-banding a sheet is expected to have. Every part reads this to pick its own set.
 */
const SheetContext = createContext(false)

/** The drawer's parts under the dialog's names — the ones in play here are the same set. */
const DrawerParts = Drawer as unknown as typeof DialogPrimitive

function useParts() {
  return use(SheetContext) ? DrawerParts : DialogPrimitive
}

function Dialog(props: DialogPrimitive.Root.Props) {
  const sheet = useBelowSm()
  const Root = sheet ? DrawerParts.Root : DialogPrimitive.Root

  return (
    <SheetContext value={sheet}>
      <Root {...props} />
    </SheetContext>
  )
}

function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  const { Trigger } = useParts()
  return <Trigger {...props} />
}

/** `hideClose` from `DialogContent`, read by `DialogHeader` so its own X follows suit. */
const DialogCloseContext = createContext(false)

/** The one X: a ghost button in the header row when there is a header, else pinned to the corner. */
function DialogX({ className, ...props }: ComponentProps<"button">) {
  const { Close } = useParts()

  return (
    <Close
      render={<Button variant="ghost" aria-label="Close" prefix={<XIcon />} />}
      className={className}
      {...props}
    />
  )
}

function DialogTitle(props: DialogPrimitive.Title.Props) {
  const { Title } = useParts()
  return <Title {...props} />
}

function DialogDescription(props: DialogPrimitive.Description.Props) {
  const { Description } = useParts()
  return <Description {...props} />
}

/**
 * The dialog's own timing, pinned rather than left to `tailwindcss-animate`'s 150ms on the
 * browser default `ease`: a modal is the system's slowest move, so it enters on the one motion
 * curve over 200ms and leaves faster and plainer, having nothing left to announce. The backdrop
 * rides the same numbers so ink and panel arrive together.
 */
const dialogAnimationClasses = [
  "data-open:duration-200 data-open:animate-in data-open:ease-out-expo",
  "data-closed:duration-150 data-closed:animate-out data-closed:ease-out",
]

const dialogOverlayAnimationClasses = [
  ...dialogAnimationClasses,
  "data-open:fade-in-0 data-closed:fade-out-0",
]

/**
 * How a drawer's backdrop comes and goes: a transition, not a keyframe animation. The drawer
 * stays mounted for its own longer close, and a `fade-out` animation would end early and hand
 * the backdrop back at full strength for the rest of it. This also lets the backdrop thin out
 * under the finger, and leave on the curve the swipe's own momentum sets.
 */
const drawerBackdropClasses = [
  "opacity-[calc(1-var(--drawer-swipe-progress,0))]",
  "transition-opacity duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-swiping:duration-0",
  "data-starting-style:opacity-0 data-ending-style:opacity-0",
  "data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)]",
]

/** The ink-and-blur backdrop behind the dialog. Rendered by `DialogContent`. */
function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  const sheet = use(SheetContext)
  const { Backdrop } = useParts()

  return (
    <Backdrop
      // Base UI renders no backdrop for a dialog opened from inside another one. Each dialog
      // draws its own, so a stack reads as a stack: the one underneath sits behind a dim of
      // its own rather than staying as crisp as the dialog on top of it.
      forceRender
      className={cn(
        // The blur is static: only the ink's opacity animates, so the page behind never
        // sharpens and re-blurs mid-transition. `dialog-overlay` is what the reduced
        // transparency rule in `styles.css` turns the blur off through.
        "dialog-overlay fixed inset-0 z-50 bg-scrim supports-[backdrop-filter]:backdrop-blur-xs",
        sheet ? drawerBackdropClasses : dialogOverlayAnimationClasses,
        className,
      )}
      {...props}
    />
  )
}

const dialogContentVariants = variants({
  // Only ever rendered from `sm` up: under it the dialog is a drawer instead (`sheetPopup`).
  // The popup carries no padding of its own: every section owns its own band, a `DialogBody`
  // for the padded block, a `DialogHeader` and `DialogFooter` for the ones with a hairline.
  base: [
    "fixed left-1/2 z-50 grid w-[calc(100vw-2rem)] -translate-x-1/2 overflow-y-auto rounded-xl bg-card shadow-ring-popup outline-none",
    // The corner X is the fallback for a dialog with no header; a header hosts its own. Matched
    // on the content rather than as the header's sibling, so a header wrapped in a `contents`
    // form still retires it instead of leaving two X's stacked in the corner.
    "has-[[data-slot=dialog-header]]:[&>[data-slot=dialog-corner-close]]:hidden",
    ...dialogAnimationClasses,
    "data-open:fade-in-0 data-closed:fade-out-0",
    "data-open:zoom-in-98 data-closed:zoom-out-98",
    "data-open:slide-in-from-bottom-4 data-closed:slide-out-to-bottom-4",
  ],

  variants: {
    size: {
      xs: "max-w-xs",
      sm: "max-w-sm",
      md: "max-w-md",
      lg: "max-w-lg",
      xl: "max-w-xl",
      "2xl": "max-w-2xl",
      "3xl": "max-w-3xl",
      "4xl": "max-w-4xl",
      "5xl": "max-w-5xl",
    },

    /**
     * Pin the dialog near the top of the viewport instead of centering it, so its height can
     * change without the whole thing jumping. A dialog opened from inside another one carries
     * Base UI's `data-nested` and sits a little lower, so the stack is visible as a stack —
     * each portal is its own subtree, so no sibling selector can see the one underneath.
     */
    fixed: {
      true: "top-[10vh] max-h-[calc(90vh-2rem)] data-nested:top-[calc(10vh+2.5rem)] data-nested:max-h-[calc(90vh-4.5rem)]",
      false: "top-1/2 max-h-[calc(100vh-2rem)] -translate-y-1/2",
    },
  },

  defaultVariants: {
    size: "md",
    fixed: true,
  },
})

type DialogContentProps = Omit<DialogPrimitive.Popup.Props, "className"> &
  VariantProps<typeof dialogContentVariants> & {
    className?: string

    /**
     * Hide the close button in the top right corner, for a dialog that must be dismissed
     * through one of its own actions.
     */
    hideClose?: boolean
  }

/**
 * The sheet itself: full width against the bottom edge, following the finger down and then
 * either springing back or riding the swipe's own momentum out. `touch-none` hands vertical
 * drags to the drawer; the body inside takes them back with `touch-auto` and only gives them
 * up once it is scrolled to the top, so a swipe on a scrolled list scrolls it.
 */
const sheetPopup = [
  "flex max-h-[calc(100dvh-3rem)] w-full touch-none flex-col overflow-hidden rounded-t-xl bg-card shadow-ring-popup outline-none",
  "[transform:translateY(var(--drawer-swipe-movement-y))]",
  "transition-transform duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)]",
  "data-swiping:select-none data-swiping:duration-0",
  "data-starting-style:[transform:translateY(100%)] data-ending-style:[transform:translateY(100%)]",
  "data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)]",
]

const sheetContent = [
  // `relative` anchors the corner X, as `fixed` does on the dialog's own popup.
  "relative grid min-h-0 flex-1 touch-auto overflow-y-auto overscroll-contain",
  // As on the dialog: a header brings its own X, so the corner fallback stands down.
  "has-[[data-slot=dialog-header]]:[&>[data-slot=dialog-corner-close]]:hidden",
  // Room past the home indicator under whatever section sits last; the grabber covers the top.
  // A footer band cancels this padding with a negative margin and carries the inset itself, so
  // its fill reaches the sheet's bottom edge instead of stopping short of it.
  "pb-[env(safe-area-inset-bottom)]",
]

function DialogContent({
  className,
  children,
  size,
  fixed,
  hideClose,
  ...props
}: DialogContentProps) {
  const sheet = use(SheetContext)

  const body = (
    <>
      <DialogCloseContext value={!!hideClose}>{children}</DialogCloseContext>

      {/* Corner fallback for a dialog without a `DialogHeader`, which hosts the X itself. */}
      {!hideClose && (
        <DialogX
          data-slot="dialog-corner-close"
          className="absolute top-3 right-3 z-20 pointer-coarse:top-1.5 pointer-coarse:right-1.5"
        />
      )}
    </>
  )

  // A sheet spans the phone's width, so `size` has nothing to constrain and is dropped.
  if (sheet) {
    return (
      <Drawer.Portal>
        <DialogOverlay />

        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end">
          <Drawer.Popup
            className={cn(sheetPopup)}
            {...(props as ComponentProps<typeof Drawer.Popup>)}
          >
            {/* The grabber: says the sheet pulls down, and is the one part always in reach. */}
            <div className="mx-auto my-2.5 h-1 w-9 shrink-0 rounded-full bg-border" />

            <Drawer.Content className={cn(sheetContent, className)}>{body}</Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    )
  }

  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />

      <DialogPrimitive.Popup
        className={dialogContentVariants({ size, fixed, className })}
        {...props}
      >
        {body}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  )
}

/**
 * What a dialog is showing, kept alive through its close animation. A dialog driven by
 * `open={!!row}` loses `row` the instant it closes, so its body unmounts and the popup fades
 * out as an empty box with a stray footer. Render what this returns instead of the state
 * itself, and the last row stays on screen until the animation ends.
 */
export function useDialogValue<T>(value: T | null | undefined): T | null {
  // Adjusting state while rendering, which React supports for exactly this — deriving from a
  // value that changed — and which a ref written during render would only fake.
  const [last, setLast] = useState<T | null>(value ?? null)

  if (value != null && value !== last) {
    setLast(value)
  }

  return value ?? last
}

/**
 * The padded block a dialog's content sits in, holding its own header when that header has no
 * hairline of its own. A dialog whose body scrolls or splits into panes lays out those regions
 * itself instead, so the column names and the panes reach the popup's edges.
 */
function DialogBody({ className, ...props }: ComponentProps<"div">) {
  return (
    // `first:max-sm:pt-3` closes the gap under the sheet's grabber, which stands in for the
    // top padding whenever the body is the sheet's first section.
    <div
      className={cn("flex min-h-0 flex-col gap-6 p-6 first:max-sm:pt-3", className)}
      {...props}
    />
  )
}

const dialogHeaderVariants = variants({
  // `relative` anchors the X, which leaves the row under `sm` where the card header stacks.
  base: "relative",

  variants: {
    /**
     * Give the header its own band: a hairline and the padding to sit on. It belongs to a
     * dialog that owns its body as a region — one that scrolls under the header, or splits
     * into panes. A dialog whose body is a single `DialogBody` block holds its header inside
     * that block instead, with nothing drawn under it.
     */
    bordered: {
      true: "border-b px-6 py-5",
    },
  },
})

type DialogHeaderProps = Omit<ComponentProps<typeof SectionHeader>, "title" | "description"> &
  VariantProps<typeof dialogHeaderVariants> & {
    title: ReactNode
    description?: ReactNode
  }

/**
 * The standard dialog heading: a card-scale `SectionHeader` whose title and description are wired to
 * Base UI's `DialogTitle` / `DialogDescription` for accessibility. Extra children render after
 * them, and the dialog's X sits at the end of the row, centred on the title line.
 */
function DialogHeader({
  title,
  description,
  bordered,
  className,
  children,
  ...props
}: DialogHeaderProps) {
  const hideClose = use(DialogCloseContext)

  return (
    <SectionHeader
      size="card"
      data-slot="dialog-header"
      className={dialogHeaderVariants({ bordered, className })}
      {...props}
    >
      <SectionHeaderBody>
        {/* A step smaller in the bottom sheet, where the title is a row label, not a page
            heading. */}
        <DialogTitle render={<SectionHeaderTitle className="max-sm:text-base" />}>
          {title}
        </DialogTitle>

        {description && (
          <DialogDescription render={<SectionHeaderDescription />}>{description}</DialogDescription>
        )}
      </SectionHeaderBody>

      {children}

      {!hideClose && (
        // A box the height of the title line (28px, 24px in the sheet), so the X centres on the
        // title whatever sits under it; pulled out by 6px so the glyph's edge sits on the same
        // inset as the title's. Under `sm` the card header stacks into a column, so the box
        // leaves the flow and pins itself to the title line instead.
        <div
          className={cn(
            "-mr-1.5 flex h-7 shrink-0 items-center self-start max-sm:absolute max-sm:mr-0 max-sm:h-6",
            bordered ? "max-sm:top-5 max-sm:right-4.5" : "max-sm:top-0 max-sm:-right-1.5",
          )}
        >
          <DialogX />
        </div>
      )}
    </SectionHeader>
  )
}

/**
 * The band a dialog's actions sit in: a hairline, the canvas fill that sets it apart from the
 * white body above, and room past the home indicator on a bottom sheet. Every dialog with
 * actions wears it, whether or not its header has a hairline of its own.
 */
function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-col-reverse flex-wrap gap-2 border-t bg-background px-6 py-4 sm:flex-row sm:justify-end",
        // On a sheet the band runs to the bottom edge: the negative margin swallows the
        // scroll container's home-indicator inset, and the padding gives that room back
        // inside the fill. The stack reads primary first, so a destructive button is not the
        // one sitting under the thumb.
        "max-sm:-mb-[env(safe-area-inset-bottom)] max-sm:pb-[calc(1.75rem+env(safe-area-inset-bottom))]",
        className,
      )}
      {...props}
    />
  )
}

function DialogClose({ ...props }: ComponentProps<typeof Button>) {
  const { Close } = useParts()
  return <Close render={<Button variant="secondary" {...props} />} />
}

/**
 * The side panel: pinned to the left edge at full height, following the finger left and then
 * either springing back or riding the swipe's own momentum out, as the sheet does downward.
 */
const sidePopup = [
  "flex h-full w-70 touch-none flex-col border-r bg-background outline-none",
  "[transform:translateX(var(--drawer-swipe-movement-x))]",
  "transition-transform duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)]",
  "data-swiping:select-none data-swiping:duration-0",
  "data-starting-style:[transform:translateX(-100%)] data-ending-style:[transform:translateX(-100%)]",
  "data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)]",
]

type SideDrawerProps = Omit<Drawer.Root.Props, "children"> & {
  /**
   * The element that opens the panel, and closes it while it is open. It stays outside the
   * panel, so a shell whose bar owns the toggle keeps one button for both states.
   */
  trigger: ReactElement

  /**
   * Where the panel and its scrim start, measured from the top of the viewport: a CSS length
   * for a shell with a sticky bar that stays above them. They span the full height by default.
   */
  offset?: string

  /** Classes for the panel itself. */
  className?: string
  children: ReactNode
}

/**
 * A panel sliding in from the left edge over a scrim: the phone's navigation drawer. Escape,
 * a tap on the scrim, a swipe to the left and a press on the trigger all close it.
 */
function SideDrawer({ trigger, offset, className, children, ...props }: SideDrawerProps) {
  // The scrim and the panel hang below whatever the shell keeps above them, so the bar holding
  // the trigger is never dimmed and stays in reach.
  const inset = { top: offset }

  return (
    <Drawer.Root swipeDirection="left" {...props}>
      <Drawer.Trigger render={trigger} />

      <Drawer.Portal>
        <Drawer.Backdrop
          style={inset}
          className={cn(
            "dialog-overlay fixed inset-0 z-50 bg-scrim supports-[backdrop-filter]:backdrop-blur-xs",
            drawerBackdropClasses,
          )}
        />

        <Drawer.Viewport style={inset} className="fixed inset-0 z-50 flex">
          <Drawer.Popup className={cn(sidePopup, className)}>
            <Drawer.Content className="flex min-h-0 flex-1 touch-auto flex-col overflow-y-auto overscroll-contain">
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  SideDrawer,
}
