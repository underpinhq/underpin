import { cn } from "./variants"

// Keep the last exit frame until Base UI unmounts the popup to prevent a flash.
export const popoverAnimationClasses = [
  "origin-(--transform-origin) data-instant:duration-0",
  "data-open:duration-150 data-open:animate-in data-open:ease-out-expo data-open:fade-in-0 data-open:zoom-in-97",
  "data-closed:duration-100 data-closed:animate-out data-closed:fill-mode-forwards data-closed:ease-out data-closed:fade-out-0 data-closed:zoom-out-97",
  "data-[side=bottom]:slide-in-from-top-2 data-[side=bottom]:slide-out-to-top-2",
  "data-[side=left]:slide-in-from-right-2 data-[side=left]:slide-out-to-right-2",
  "data-[side=right]:slide-in-from-left-2 data-[side=right]:slide-out-to-left-2",
  "data-[side=top]:slide-in-from-bottom-2 data-[side=top]:slide-out-to-bottom-2",
]

// Transitions can reverse mid-fade when the pointer returns.
export const tooltipAnimationClasses = [
  "origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-out-expo",
  "data-starting-style:opacity-0 motion-safe:data-starting-style:scale-96",
  "data-ending-style:opacity-0 data-ending-style:duration-100 data-ending-style:ease-out",
  "data-instant:transition-none",
]

// Let mouse clicks reach the next control, but intercept touch dismissals and swipes.
export const popupBackdropClasses =
  "pointer-events-none fixed inset-0 z-50 touch-none pointer-coarse:pointer-events-auto"

export const popupSurfaceClasses =
  "rounded-lg border border-edge-float bg-overlay text-ink shadow-overlay"

/** Use on a single chevron inside a button that sets `aria-expanded`. */
export const chevronTurnClasses =
  "transition-[rotate] duration-200 ease-out group-aria-expanded/button:rotate-180"

export const POPUP_SIDE_OFFSET = 6

export const tooltipSurfaceClasses = "border border-edge-float bg-overlay text-ink text-xs"
export const tooltipLabelClasses = "text-ink-muted"
export const tooltipRuleClasses = "border-edge"

export const eyebrowClasses = "text-xs font-medium text-ink-muted"

/** Set the size separately with `text-figure` or a fluid size and `leading-figure`. */
export const figureClasses = "font-display font-semibold tracking-figure tabular-nums"

/** Set the tile size separately. The icon stays at 20px. */
export const iconTileClasses =
  "flex shrink-0 items-center justify-center rounded-lg border border-edge-strong bg-surface text-ink-secondary shadow-resting [&_svg]:size-5"

/** Use `max-w-none` when the container already limits the line length. */
export const descriptionClasses = "max-w-prose text-copy text-ink-muted"

/**
 * Put `data-press-target` on the primary link or button so secondary actions leave the row alone.
 */
export const rowPressClasses = [
  "transition-colors duration-0 ease-out",
  "has-[[data-press-target]:active:not(:focus-visible)]:bg-fill has-[[data-press-target]:active:not(:focus-visible)]:duration-150",
].join(" ")

/** Keep horizontal padding on the component because `cn` preserves both `px-2` and `pl-8`. */
export const popupItemClasses = cn(
  "flex cursor-pointer select-none items-center rounded-sm py-1.75 pointer-coarse:min-h-8",
  "text-control",
  "text-ink-secondary outline-none focus:bg-fill focus:text-ink data-highlighted:bg-fill data-highlighted:text-ink data-disabled:cursor-not-allowed data-disabled:opacity-50",
  // Base UI marks keyboard focus with `focus` in menus and selects and `data-highlighted` in
  // comboboxes and autocomplete.
)

// The negative separator margin cancels the list’s `p-1`.
export const popupGroupLabelClasses = cn("px-2 pt-1.5 pb-1", eyebrowClasses)
export const popupSeparatorClasses = "-mx-1 my-1 h-px shrink-0 bg-edge"

/** The row that holds a popup’s search icon and field above its list. */
export const popupSearchRowClasses = "flex shrink-0 items-center gap-2 border-b px-3 text-ink-muted"
export const popupSearchInputClasses =
  "h-9 min-w-0 flex-1 bg-transparent text-control text-ink outline-none placeholder:text-ink-muted pointer-coarse:h-10"

export const popupEmptyClasses = cn(
  "px-3 py-2",
  "text-control",
  "text-ink-muted empty:m-0 empty:p-0",
)

export const monoTextClasses = "font-mono text-xs"

/** Put borders on individual cells so sticky headings keep their edges on whole pixels. */
export const separateTableClasses = "w-full table-fixed border-separate border-spacing-0"

/** Set `top-*` to the height of any controls pinned above the table. */
export const groupHeadingClasses = [
  "sticky z-10 h-8 border-b text-left font-semibold text-ink text-xs",
  "bg-[color-mix(in_oklab,var(--color-fill)_40%,var(--color-surface))]",
].join(" ")
