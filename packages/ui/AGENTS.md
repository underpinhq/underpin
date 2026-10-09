# packages/ui: @dirstack/ui

`apps/web` is built on `@dirstack/ui`, which now lives **in this repo** at `packages/ui`: Base UI + Tailwind v4, consumed straight from source, no build step. It is a vendored fork of the published `@dirstack/ui` (`~/sites/dirstack/ui`, also used by Revinel), forked here for the duration of active development; changes flow back upstream in one batch later, so **keep the diff portable** — no imports of `@highseat/*` packages, no product-specific code. It deliberately keeps the published name so imports read the same on both sides; `apps/web` pins it as `"workspace:*"`, which makes a silent fall-back to the npm copy impossible.

## Rules

- Inside `packages/ui`, use relative imports (`../lib/variants`), never `~` — that alias belongs to `apps/web`.
- Colours are semantic tokens only (`bg-card`, `bg-muted`, `text-muted-foreground`, `border-border`, `text-danger-foreground`, `var(--color-chart-1)`). Never `bg-white`, `text-gray-*`, hex, or `dark:` variants — dark mode comes from the package's `light-dark()` tokens and `data-theme` on `<html>`.
- **One class merge per component.** `variants()` is tailwind-variants and already merges the `className` it is handed, so a component passes the caller's class into that call: `xVariants({ size, className })`, or `xVariants({ size, className: cn("own classes", className) })` when it layers its own. Never `cn(xVariants({ ..., className }))` (a second merge) and never `cn(xVariants(...), className)`, except on any Base UI part whose `className` is a state function (`autocomplete.tsx`, `combobox.tsx`, `tabs.tsx`, `segmented-control.tsx`, `switch.tsx`, `checkbox.tsx`, `radio-group.tsx`), which `variants()` rejects; each such site says so in a comment. `cn()` alone is for a component with no variants object
- Context uses the React 19 API: `use(Context)` and `<Context value={...}>`, never `useContext` or `<Context.Provider>`
- **An open popup holds the page still.** Every dialog, sheet, drawer, menu, select and popover is modal: the page under it does not scroll, and a press outside only closes it. Base UI defaults to that for all but the popover, which `Popover` sets; never pass `modal={false}`. Base UI skips the lock when a touch opens an anchored popup, so the menu, select and popover content each render a transparent `touch-none` backdrop (`popupBackdropClasses`) that stops a drag beside the popup. A combobox and an autocomplete stay non-modal, so their field keeps taking clicks and typing while the list is open
- **Under `sm` only a dialog is a sheet.** A dialog is a task of its own (fields and actions), so on a phone it rises from the bottom edge as a Base UI Drawer you can swipe away, its shape read once as it opens (`usePopupSheet`). A menu, select, popover, combobox and autocomplete is a quick pick off a trigger, so it hangs off that trigger at every width, where the finger already is; it flips to whichever side has room and scrolls within it. A pick that grows into a small form of its own (the custom date range) renders a `Dialog` on a phone instead, through `useSheetWhileOpen`
- A media query goes through `useMediaQuery` in `lib/media.ts`, or `matchesMedia` for a one-off read inside a callback; do not add another `useSyncExternalStore` listener. Oxlint rejects a bare `matchMedia` in `apps/web` and `packages/ui`, and `localStorage` anywhere in `apps/web` but `lib/prefs.ts`
- The package is consumed as source but published for a Next.js product too, so the `"use client"` directives stay
- The public surface (components, exported prop types) is not pruned here even when nothing in `apps/web` uses it; the upstream product might

## TanStack Charts

`TimeSeriesChart` is drawn with `@tanstack/charts` (pinned exactly; its minors may break) through the React adapter's `/react/tooltip` entry and the `motion()` renderer. `Sparkline` is plain SVG on purpose, so a page that only lists sites never loads the runtime.

- A chart definition's identity is its update boundary: each new one rebuilds the scene. Memoize it only where its inputs are stable; `TimeSeriesChart` builds one per render because its callers hand it fresh rows and formatters every time
- Grid lines default to 11% opacity and tick labels to 68%; set `strokeOpacity`/`opacity` to 1 to get the token colour as written
- A click pins the built-in tooltip unless the definition sets `tooltip.sticky: false`, which a chart with its own click action needs
- A chart declares gradients but not SVG patterns: a pattern lives in a sibling hidden `<svg>` and a mark reaches it with `fill: "url(#id)"`
- On a touch screen a tap leaves the bucket focused and its tooltip open; `TimeSeriesChart` dismisses it on lift through the `dismiss` the tooltip body receives
