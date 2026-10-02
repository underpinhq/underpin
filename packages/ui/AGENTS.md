# packages/ui: @dirstack/ui

`apps/web` is built on `@dirstack/ui`, which now lives **in this repo** at `packages/ui`: Base UI + Tailwind v4, consumed straight from source, no build step. It is a vendored fork of the published `@dirstack/ui` (`~/sites/dirstack/ui`, also used by Revinel), forked here for the duration of active development; changes flow back upstream in one batch later, so **keep the diff portable** — no imports of `@analytics/*` packages, no product-specific code. It deliberately keeps the published name so imports read the same on both sides; `apps/web` pins it as `"workspace:*"`, which makes a silent fall-back to the npm copy impossible.

## Rules

- Inside `packages/ui`, use relative imports (`../lib/variants`), never `~` — that alias belongs to `apps/web`.
- Colours are semantic tokens only (`bg-card`, `bg-muted`, `text-muted-foreground`, `border-border`, `text-danger-foreground`, `var(--color-chart-1)`). Never `bg-white`, `text-gray-*`, hex, or `dark:` variants — dark mode comes from the package's `light-dark()` tokens and `data-theme` on `<html>`.
- **One class merge per component.** `variants()` is tailwind-variants and already merges the `className` it is handed, so a component passes the caller's class into that call: `xVariants({ size, className })`, or `xVariants({ size, className: cn("own classes", className) })` when it layers its own. Never `cn(xVariants({ ..., className }))` (a second merge) and never `cn(xVariants(...), className)`, except on any Base UI part whose `className` is a state function (`autocomplete.tsx`, `tabs.tsx`, `switch.tsx`, `checkbox.tsx`, `radio-group.tsx`), which `variants()` rejects; each such site says so in a comment. `cn()` alone is for a component with no variants object
- Context uses the React 19 API: `use(Context)` and `<Context value={...}>`, never `useContext` or `<Context.Provider>`
- A media query goes through `useMediaQuery` in `lib/media.ts`, or `matchesMedia` for a one-off read inside a callback; do not add another `useSyncExternalStore` listener. Oxlint rejects a bare `matchMedia` in `apps/web` and `packages/ui`, and `localStorage` anywhere in `apps/web` but `lib/prefs.ts`
- The package is consumed as source but published for a Next.js product too, so the `"use client"` directives stay
- The public surface (components, exported prop types) is not pruned here even when nothing in `apps/web` uses it; the upstream product might
