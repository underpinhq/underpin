import { cn } from "./variants"

/**
 * Enter/exit animation classes for Base UI popups (Menu, Select, Popover, …).
 * Keyed on Base UI's `data-open`/`data-closed` state attributes and the positioner's
 * `data-[side=*]`, with the zoom anchored to the `--transform-origin` Base UI exposes on
 * the popup. Animation utilities (and their `duration-*`/`ease-*` bindings) come from
 * `tailwindcss-animate`.
 *
 * The `data-closed` animation is essential: Base UI keeps the popup mounted until the
 * exit animation finishes, so without it there is no close animation at all.
 *
 * Feel: a barely-there 98% zoom and a 2px directional slide. Enter is 100ms on
 * `--ease-out-expo`; exit is a plainer 150ms ease-out, since a popup on its way out has nothing
 * to announce. `data-instant` collapses the duration to 0 so Base UI's instant transitions
 * (keyboard nav between items, grouped tooltips) don't stutter.
 */
export const popoverAnimationClasses = [
  "origin-(--transform-origin) data-instant:duration-0",
  "data-open:duration-100 data-open:animate-in data-open:ease-out-expo data-open:fade-in-0 data-open:zoom-in-98",
  "data-closed:duration-150 data-closed:animate-out data-closed:ease-out data-closed:fade-out-0 data-closed:zoom-out-98",
  "data-[side=bottom]:slide-in-from-top-2 data-[side=bottom]:slide-out-to-top-2",
  "data-[side=left]:slide-in-from-right-2 data-[side=left]:slide-out-to-right-2",
  "data-[side=right]:slide-in-from-left-2 data-[side=right]:slide-out-to-left-2",
  "data-[side=top]:slide-in-from-bottom-2 data-[side=top]:slide-out-to-bottom-2",
]

/**
 * How a tooltip comes and goes. Transitions rather than the popups' keyframes, so a pointer that
 * leaves and returns mid-way turns the panel around from where it is instead of restarting it.
 * The panel grows out of its arrow's tip (`--transform-origin`) from 96% while it fades in, and
 * only fades on the way out, faster than it came: nothing travels, since a tooltip opens on
 * every pass of the pointer and movement there costs attention each time. The scale is left out
 * for a reader who asks for reduced motion, and `data-instant` (a keyboard focus, a sibling
 * taking over within the provider's timeout, a dismissal) skips the transition altogether.
 */
export const tooltipAnimationClasses = [
  "origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-out-expo",
  "data-starting-style:opacity-0 motion-safe:data-starting-style:scale-96",
  "data-ending-style:opacity-0 data-ending-style:duration-100 data-ending-style:ease-out",
  "data-instant:transition-none",
]

/**
 * The invisible layer between an anchored popup (a menu, a select, a popover) and the page.
 * Base UI locks the page's scroll under a modal popup, but not after a touch opened it, so a
 * drag beside the popup would still scroll the page: `touch-none` here stops that drag. A tap
 * on the layer closes the popup like any press outside it.
 */
export const popupBackdropClasses = "fixed inset-0 z-50 touch-none"

/**
 * The panel every floating list and popover is drawn on: popover fill, rounded corners, and
 * `shadow-popup`, which carries the 1px edge as its first layer. Menu, Combobox, Select,
 * Autocomplete and Popover share it so they read as the same card.
 */
export const popupSurfaceClasses = "rounded-md bg-popover text-popover-foreground shadow-popup"

/**
 * The distance from a popup to the trigger it opens from. Both edges are rings drawn a pixel
 * outside their boxes, so the gap a reader sees is two pixels narrower than this.
 */
export const POPUP_SIDE_OFFSET = 8

/**
 * Marks that share one spot and cross-fade with a state: the outgoing mark shrinks, blurs and
 * fades, and the incoming one grows back into place. Reduced motion keeps the fade and drops
 * the growth and the blur. `IconSwap` swaps two marks with it; a status tile that cycles
 * through several marks gives each one `transition` and either `shown` or `hidden`.
 */
export const iconSwapClasses = {
  transition: [
    "transition-[opacity,filter,scale] duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
    "motion-reduce:transition-[opacity] motion-reduce:scale-100 motion-reduce:blur-none",
  ],
  shown: "scale-100 opacity-100 blur-none",
  hidden: "scale-[0.25] opacity-0 blur-[4px]",
}

/**
 * The surface every tooltip on the site is drawn on, Base UI's and the chart's alike: the popup
 * panel at caption size under the lower tooltip shadow, so a tooltip reads as the same card as
 * a menu or a popover, only smaller and closer to the page. `tooltipLabelClasses` mutes a label
 * against it and `tooltipRuleClasses` draws a rule inside it.
 */
export const tooltipSurfaceClasses =
  "rounded-md bg-popover text-popover-foreground shadow-tooltip text-xs"
export const tooltipLabelClasses = "text-muted-foreground"
export const tooltipRuleClasses = "border-border"

/**
 * Small muted label over a group of items: sidebar sections, menu groups. One place so every
 * eyebrow in the app shares its size and weight.
 */
export const eyebrowClasses = "text-[0.6875rem]/tight font-medium text-muted-foreground"

/**
 * The smallest label in the system: a chart axis tick, a calendar weekday header. Size only,
 * since the colour is `fill-*` inside an SVG and `text-*` outside one.
 */
export const tickLabelClasses = "text-[0.6875rem]"

/**
 * A 20px glyph in a muted circle over a heading: an empty state, a step reached from a link.
 * The caller sets the circle's size.
 */
export const iconTileClasses =
  "flex shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground [&_svg]:size-5"

/**
 * Muted supporting copy under a heading, label, or control: one step under the 14px label it
 * sits beneath, at the control size the rest of the chrome uses, on the 1.5 prose line, since a
 * description is a sentence to read rather than a label to scan. The `length:` hint is what
 * keeps it a font size through the class-merge engines (see `controlTextClasses`).
 */
export const descriptionClasses =
  "text-(length:--text-control) leading-normal text-muted-foreground"

/**
 * The default control font size + line height (buttons, inputs, selects, menu items, tabs,
 * toasts). Written as an arbitrary `length:` font-size plus a paired `leading-*` rather than
 * a `text-control` theme utility on purpose: a *named* custom text size is invisible to the
 * class-merge engines (`cn` and tailwind-variants' twMerge), which fall back to treating
 * `text-control` as a text COLOR and drop it the moment a variant adds its own
 * `text-secondary-foreground`/`text-background`/... , leaving the control to inherit the
 * page's 16px. The `length:` hint keeps it classified as a font-size so it survives the merge.
 */
export const controlTextClasses =
  "text-(length:--text-control) leading-(--text-control--line-height)"

/**
 * One row in any floating list. Vertical padding, control text, secondary foreground,
 * disabled state, and the highlight. The highlight covers both `focus` (Menu, Select) and
 * `data-highlighted` (Combobox, Autocomplete) because Base UI drives those primitives
 * differently; carrying both selectors keeps every list lighting up the same way. Horizontal
 * padding stays on the component: `px-2`, or `pl-8` on an inset menu item. `cn` does not treat
 * those as the same group, so a shared `px-2` would sit beside the inset and fight it. Menu
 * and Select add `pointer-coarse:min-h-10` for a finger-sized target; Combobox lists are long
 * enough that the same floor stretches them.
 */
export const popupItemClasses = cn(
  "flex cursor-pointer select-none items-center rounded-sm py-1.5",
  controlTextClasses,
  "text-secondary-foreground outline-none focus:bg-accent focus:text-accent-foreground data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:opacity-50",
)

/**
 * Group heading and divider around the rows of a floating list. The list itself pads with
 * `p-1` so a separator's `-mx-1` reaches the panel edge.
 */
export const popupGroupLabelClasses = cn("px-2 pt-1.5 pb-1", eyebrowClasses)
export const popupSeparatorClasses = "-mx-1 my-1 h-px bg-border"

/**
 * The line that stands in for a floating list while nothing matches, or reports its loading
 * state. It collapses to nothing while it has no text.
 */
export const popupEmptyClasses = cn(
  "px-3 py-2",
  controlTextClasses,
  "text-muted-foreground empty:m-0 empty:p-0",
)

/**
 * A string a machine wrote: an id, a path, an event name, a header value. Mono, so a column of
 * them lines up on its stem and the one that differs is the one you see, and a step down from
 * the body size, since mono carries more ink per character and reads larger beside the sans it
 * sits next to.
 */
export const monoTextClasses = "font-mono text-xs"

/**
 * A table whose hairlines are borders on its cells rather than on its rows. The collapsed
 * model splits every 1px line between the two rows it parts, which puts the rows on half
 * pixels and a stuck heading half a pixel off its slot; the separate model keeps a border
 * inside its cell, where it moves with the cell when the cell sticks. Row borders do not
 * paint in this model, so every hairline is on a `th` or a `td`.
 */
export const separateTableClasses = "w-full table-fixed border-separate border-spacing-0"

/**
 * The heading cell that cuts a table into runs: a day of a feed, a group of a detail view.
 * Set in the foreground weight rather than as a muted eyebrow, since it is what a reader
 * scans for. It sticks while its own `<tbody>` is in view and is pushed out by the next one,
 * so the run a reader is in is always named at the top. Opaque: the rows slide under it. The
 * caller sets `top-*`, which depends on what else is pinned above the table.
 */
export const groupHeadingClasses = [
  "sticky z-10 h-8 border-b text-left font-semibold text-foreground text-xs",
  "bg-[color-mix(in_oklab,var(--color-muted)_40%,var(--color-card))]",
].join(" ")
