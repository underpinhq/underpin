"use client"

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Drawer } from "@base-ui/react/drawer"
import {
  type ComponentProps,
  createContext,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  use,
  useState,
} from "react"
import { CancelIcon } from "../../lib/icons"
import { usePopupSheet } from "../../lib/media"
import { mergeClassName } from "../../lib/merge-class-name"
import { cn, variants, type VariantProps } from "../../lib/variants"
import { Button } from "./button"
import {
  SectionHeader,
  SectionHeaderBody,
  SectionHeaderDescription,
  SectionHeaderTitle,
} from "./section-header"

const SheetContext = createContext(false)

/** Returns whether the current dialog opened as a bottom sheet. Resizing leaves it unchanged. */
function useDialogSheet() {
  return use(SheetContext)
}

type DialogProps = Omit<
  Drawer.Root.Props,
  | "swipeDirection"
  | "snapPoints"
  | "snapPoint"
  | "defaultSnapPoint"
  | "onSnapPointChange"
  | "snapToSequentialPoints"
>

/**
 * Opens a modal dialog that becomes a bottom sheet below `sm`. The shape stays fixed until the
 * dialog closes.
 */
function Dialog(props: DialogProps) {
  return <Drawer.Root {...props} />
}

function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger {...props} />
}

const DialogCloseContext = createContext(false)

function DialogX({ className, ...props }: ComponentProps<"button">) {
  return (
    <DialogPrimitive.Close
      render={<Button variant="ghost" aria-label="Close" prefix={<CancelIcon />} />}
      className={className}
      {...props}
    />
  )
}

function DialogTitle(props: DialogPrimitive.Title.Props) {
  return <DialogPrimitive.Title {...props} />
}

function DialogDescription(props: DialogPrimitive.Description.Props) {
  return <DialogPrimitive.Description {...props} />
}

// Hold the final frame to prevent a flash before unmount.
const dialogAnimationClasses = [
  "data-open:duration-200 data-open:animate-in data-open:ease-out-expo",
  "data-closed:duration-150 data-closed:animate-out data-closed:fill-mode-forwards data-closed:ease-out",
]

const dialogOverlayAnimationClasses = [
  ...dialogAnimationClasses,
  "data-open:fade-in-0 data-closed:fade-out-0",
]

// Reduced motion still follows a swipe, then fades from the release point.
const drawerReducedTimingClasses =
  "motion-reduce:duration-200 motion-reduce:data-ending-style:duration-150"

const drawerReducedFadeClasses = [
  drawerReducedTimingClasses,
  "motion-reduce:data-starting-style:opacity-0 motion-reduce:data-ending-style:opacity-0",
]

// A keyframe fade can finish before the drawer closes and leave the backdrop opaque.
const drawerBackdropClasses = [
  "opacity-[calc(1-var(--drawer-swipe-progress,0))]",
  "transition-opacity duration-[450ms] ease-drawer data-swiping:duration-0",
  "data-starting-style:opacity-0 data-ending-style:opacity-0",
  "data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)]",
  drawerReducedTimingClasses,
]

function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  const sheet = useDialogSheet()
  const Backdrop = sheet ? Drawer.Backdrop : DialogPrimitive.Backdrop

  return (
    <Backdrop
      // Base UI omits nested backdrops by default, so each dialog needs its own.
      forceRender
      className={mergeClassName(
        className,
        "fixed inset-0 z-50 bg-scrim",
        sheet ? drawerBackdropClasses : dialogOverlayAnimationClasses,
      )}
      {...props}
    />
  )
}

const dialogContentVariants = variants({
  base: [
    "fixed left-1/2 z-50 grid w-[calc(100vw-2rem)] -translate-x-1/2 overflow-y-auto rounded-xl border bg-surface shadow-overlay outline-none",
    // Check all descendants so a header inside a form also hides the fallback close button.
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

    /** Pin the top edge when the content changes height. Nested dialogs open slightly lower. */
    fixed: {
      true: "top-[10dvh] max-h-[calc(90dvh-2rem)] data-nested:top-[calc(10dvh+2.5rem)] data-nested:max-h-[calc(90dvh-4.5rem)]",
      false: "top-1/2 max-h-[calc(100dvh-2rem)] -translate-y-1/2",
    },
  },

  defaultVariants: {
    size: "md",
    fixed: true,
  },
})

const sheetPopup = [
  "flex max-h-[calc(100dvh-3rem)] w-full touch-none flex-col overflow-hidden rounded-t-xl border border-b-0 bg-surface shadow-overlay outline-none",
  "[transform:translateY(var(--drawer-swipe-movement-y))]",
  "transition-transform duration-[450ms] ease-drawer",
  "data-swiping:select-none data-swiping:duration-0",
  "motion-safe:data-starting-style:[transform:translateY(100%)] motion-safe:data-ending-style:[transform:translateY(100%)]",
  "data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)]",
  ...drawerReducedFadeClasses,
]

const sheetContent = [
  "relative grid min-h-0 flex-1 touch-auto overflow-y-auto overscroll-contain",
  "has-[[data-slot=dialog-header]]:[&>[data-slot=dialog-corner-close]]:hidden",
  // The footer cancels this inset and adds its own padding below the actions.
  "pb-[env(safe-area-inset-bottom)]",
]

interface DialogContentProps
  extends
    Omit<DialogPrimitive.Popup.Props, "className" | "render" | "style">,
    VariantProps<typeof dialogContentVariants> {
  className?: string
  style?: CSSProperties

  /** The element the popup renders as, such as a form, in either shape. */
  render?: ReactElement

  /** Hides the close button in both the header and the corner. */
  hideClose?: boolean

  /** Skips the dialog animation. Bottom sheets still slide. */
  instant?: boolean

  /** Set to `false` to remove the bottom sheet's grabber and swipe gesture. */
  dismissible?: boolean
}

const panelClasses = [
  "fixed inset-y-0 right-0 z-50 flex max-w-[calc(100vw-2rem)] flex-col overflow-hidden border-l border-edge-subtle bg-surface outline-none",
  "shadow-drawer",
  "has-[[data-slot=dialog-header]]:[&>[data-slot=dialog-corner-close]]:hidden",
  ...dialogAnimationClasses,
  "data-open:slide-in-from-right-full data-closed:slide-out-to-right-full",
  "motion-reduce:data-open:slide-in-from-right-0 motion-reduce:data-closed:slide-out-to-right-0",
  "motion-reduce:data-open:fade-in-0 motion-reduce:data-closed:fade-out-0",
]

type DialogShape = "dialog" | "panel"

// Choose the shape once per portal mount so resizing preserves form state.
function DialogSurface({
  className,
  children,
  size,
  fixed,
  hideClose,
  instant,
  dismissible = true,
  shape = "dialog",
  width,
  style,
  ...props
}: DialogContentProps & { shape?: DialogShape; width?: number }) {
  const sheet = usePopupSheet()
  // The animation plugin emits `animate-in` after `animate-none`, so the override needs `!`.
  const instantClasses = instant ? "data-open:animate-none! data-closed:animate-none!" : undefined

  const body = (
    <>
      <DialogCloseContext value={!!hideClose}>{children}</DialogCloseContext>

      {!hideClose && (
        <DialogX
          data-slot="dialog-corner-close"
          className="absolute top-3 right-3 z-20 pointer-coarse:top-1.5 pointer-coarse:right-1.5"
        />
      )}
    </>
  )

  if (sheet) {
    return (
      <SheetContext value>
        <DialogOverlay />

        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end">
          <Drawer.Popup
            // Base UI sets the swipe offset inline, so only an important rule pins it.
            className={cn(sheetPopup, !dismissible && "[--drawer-swipe-movement-y:0px]! pt-3")}
            style={style}
            {...props}
          >
            {dismissible && (
              <Drawer.Close
                aria-label="Close"
                tabIndex={-1}
                className="group/grabber relative mx-auto flex h-6 w-11 shrink-0 cursor-pointer items-center justify-center outline-none before:absolute before:inset-x-0 before:-inset-y-2.5"
              >
                <span className="h-1.25 w-9 rounded-full border bg-surface shadow-resting transition-[scale] duration-150 ease-out-expo group-active/grabber:scale-x-94" />
              </Drawer.Close>
            )}

            <Drawer.Content className={cn(sheetContent, className)}>{body}</Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </SheetContext>
    )
  }

  return (
    <>
      <DialogOverlay className={instantClasses} />

      <DialogPrimitive.Popup
        className={
          shape === "panel"
            ? cn(panelClasses, instantClasses, className)
            : dialogContentVariants({ size, fixed, className: cn(instantClasses, className) })
        }
        style={shape === "panel" ? { width, ...style } : style}
        {...props}
      >
        {body}
      </DialogPrimitive.Popup>
    </>
  )
}

function DialogContent(props: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogSurface {...props} />
    </DialogPrimitive.Portal>
  )
}

/**
 * Returns the last non-null value so the dialog can show its content through the closing
 * animation.
 */
export function useDialogValue<T>(value: T | null | undefined): T | null {
  const [last, setLast] = useState<T | null>(value ?? null)

  if (value != null && value !== last) {
    setLast(value)
  }

  return value ?? last
}

/** Adds padding to dialog content. Omit for edge-to-edge panes. */
function DialogBody({ className, ...props }: ComponentProps<"div">) {
  const sheet = useDialogSheet()

  return (
    <div className={cn("flex flex-col gap-6 p-6", sheet && "first:pt-3", className)} {...props} />
  )
}

const dialogHeaderVariants = variants({
  base: "relative",

  variants: {
    /** Adds padding and a divider above a separately scrolling body. */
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

/** Sets the dialog's accessible title and description. Extra children follow the description. */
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
        <DialogTitle render={<SectionHeaderTitle className="max-sm:text-base" />}>
          {title}
        </DialogTitle>

        {description && (
          <DialogDescription render={<SectionHeaderDescription />}>{description}</DialogDescription>
        )}
      </SectionHeaderBody>

      {children}

      {!hideClose && (
        // Match the title line height to keep the close button aligned when the description wraps.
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

// Extend the background under the home indicator while keeping actions above it.
const sheetFooterInset =
  "-mb-[env(safe-area-inset-bottom)] pb-[calc(1.75rem+env(safe-area-inset-bottom))]"

/** Groups actions below the dialog body. Place the primary action last. */
function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  const sheet = useDialogSheet()

  return (
    <div
      className={cn(
        // `:where()` lets a caller's `flex-nowrap` override the desktop default.
        "flex flex-col gap-2 border-t bg-canvas px-6 py-4 sm:flex-row sm:[:where(&)]:flex-wrap sm:justify-end",
        !sheet && "sticky bottom-0 z-10",
        "text-control",
        sheet && sheetFooterInset,
        className,
      )}
      {...props}
    />
  )
}

function DialogClose(props: ComponentProps<typeof Button>) {
  return <DialogPrimitive.Close render={<Button variant="secondary" {...props} />} />
}

export interface FormDialogBodyProps {
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  submit: ReactElement
  cancelLabel?: string
}

/** Place inside a form in DialogContent so the fields and footer share one submit handler. */
export function FormDialogBody({
  title,
  description,
  children,
  submit,
  cancelLabel = "Cancel",
}: FormDialogBodyProps) {
  return (
    <>
      <DialogBody>
        <DialogHeader title={title} description={description} />
        {children}
      </DialogBody>
      <DialogFooter>
        <DialogClose>{cancelLabel}</DialogClose>
        {submit}
      </DialogFooter>
    </>
  )
}

const sidePopup = [
  "relative flex h-full w-70 touch-none flex-col border-r bg-canvas shadow-drawer outline-none",
  "[transform:translateX(var(--drawer-swipe-movement-x))]",
  "transition-transform duration-[450ms] ease-drawer",
  "data-swiping:select-none data-swiping:duration-0",
  "motion-safe:data-starting-style:[transform:translateX(-100%)] motion-safe:data-ending-style:[transform:translateX(-100%)]",
  "data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)]",
  ...drawerReducedFadeClasses,
]

type SideDrawerProps = Omit<Drawer.Root.Props, "children"> & {
  /** Opens and closes the panel from outside it. */
  trigger: ReactElement

  /** CSS length that keeps a sticky header above the panel and backdrop. */
  offset?: string

  /** Accessible name for the panel. Defaults to "Menu". */
  label?: string

  className?: string
  children: ReactNode
}

/**
 * Opens a navigation drawer from the left. Swipe left, press Escape or tap the backdrop to close.
 */
function SideDrawer({
  trigger,
  offset,
  label = "Menu",
  className,
  children,
  ...props
}: SideDrawerProps) {
  const inset = { top: offset }

  return (
    <Drawer.Root swipeDirection="left" {...props}>
      <Drawer.Trigger render={trigger} />

      <Drawer.Portal>
        <Drawer.Backdrop
          style={inset}
          className={cn("fixed inset-0 z-50 bg-scrim", drawerBackdropClasses)}
        />

        <Drawer.Viewport style={inset} className="fixed inset-0 z-50 flex">
          <Drawer.Popup className={cn(sidePopup, className)}>
            <Drawer.Title className="sr-only">{label}</Drawer.Title>

            {/* Touch screen readers need a close button inside the modal because the trigger is hidden. */}
            <Drawer.Close
              render={<Button variant="secondary" size="sm" />}
              className="absolute top-1 right-2 not-focus-visible:sr-only"
            >
              Close
            </Drawer.Close>

            <Drawer.Content className="flex min-h-0 flex-1 touch-auto flex-col overflow-y-auto overscroll-contain">
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}

type SheetContentProps = Omit<DialogContentProps, "size" | "fixed"> & {
  /** Width in pixels from `sm` up. Defaults to 480. */
  width?: number
}

/**
 * Opens a side panel on the right or a full-width bottom sheet below `sm`. Set `width` instead of
 * a width class so the bottom sheet can fill the screen.
 */
function SheetContent({ width = 480, ...props }: SheetContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogSurface shape="panel" width={width} {...props} />
    </DialogPrimitive.Portal>
  )
}

type SheetHeaderProps = Omit<ComponentProps<"div">, "title"> & {
  title: ReactNode

  description?: ReactNode

  /** Controls before the close button, such as previous and next record buttons. */
  actions?: ReactNode
}

/** Sets the panel's accessible title and description and places actions beside the close button. */
function SheetHeader({ title, description, actions, className, ...props }: SheetHeaderProps) {
  const hideClose = use(DialogCloseContext)

  return (
    <div
      data-slot="dialog-header"
      className={cn(
        "flex shrink-0 items-start gap-2 border-b border-edge-subtle py-4 pr-4 pl-5",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5">
        <DialogTitle className="truncate font-display text-base font-medium tracking-micro text-ink">
          {title}
        </DialogTitle>

        {description && (
          <DialogDescription className="text-xs text-ink-muted">{description}</DialogDescription>
        )}
      </div>

      {actions && <div className="flex shrink-0 items-center gap-0.5">{actions}</div>}

      {!hideClose && (
        <DialogPrimitive.Close
          render={<Button variant="ghost" size="sm" aria-label="Close" prefix={<CancelIcon />} />}
        />
      )}
    </div>
  )
}

/** Scrolls the panel content below the header. */
function SheetBody({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5", className)}
      {...props}
    />
  )
}

/** Groups panel actions above the phone's home indicator. Place the primary action last. */
function SheetFooter({ className, ...props }: ComponentProps<"div">) {
  const sheet = useDialogSheet()

  return (
    <div
      className={cn(
        "flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-edge-subtle px-5 py-3.5 text-control",
        sheet && sheetFooterInset,
        className,
      )}
      {...props}
    />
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
  Dialog as Sheet,
  SheetBody,
  DialogClose as SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  DialogTrigger as SheetTrigger,
  SideDrawer,
  useDialogSheet,
}
