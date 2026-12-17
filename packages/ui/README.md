# @underpin/ui

React components built on [Base UI](https://base-ui.com) and styled with Tailwind CSS v4 design tokens. Each component is its own subpath, so an app loads only what it imports.

## Install

```bash
npm install @underpin/ui @base-ui/react tailwindcss tailwindcss-animate
```

Peers: `react` and `react-dom` 19 or newer, `@base-ui/react` 1, `tailwindcss` 4 and `tailwindcss-animate` 1. `@dnd-kit/core` 6, `@dnd-kit/sortable` 10 and `@dnd-kit/utilities` 3 are optional and only `@underpin/ui/sortable` needs them.

## Forms

`@underpin/ui/form` and `@underpin/ui/auth-form` use the optional peer `@tanstack/react-form`. Existing forms can keep their own registration. `@underpin/ui/auth-card` works without TanStack Form.

`SaveChangesButton` requires `@tanstack/react-form` 1.10.0 or newer. It reads `state.isDefaultValue` to stay disabled while the form matches its defaults.

`@underpin/ui/app-form` requires `@tanstack/react-form` 1.17.0 or newer. It exports `useAppForm`, `withFieldGroup` and `withForm`. Pass the result of `useAppForm` to `Form` or `AuthForm`. The hook runs `validators.onDynamic` on submit and then on every change. Override `validationLogic` to change the timing.

### Read-only previews

Import `textareaVariants` from `@underpin/ui/textarea` to give a preview the same padding, typography and border as `Textarea`. Both accept `size` (`"sm"`, `"md"` by default, or `"lg"`), `bordered` and `interactive`. Use `textareaVariants({ className: "max-h-none" })` to let the preview grow past 320px.

## Paged table counts

When a query keeps the previous rows while loading, replace `table.getCountLabel(search, query)` with a call to `useDataTableCountLabel` at the top of your component. Pass the result to `SectionHeader` as `count`.

```tsx
import { useDataTableCountLabel } from "@underpin/ui/paged-data-table"

const count = useDataTableCountLabel({ table, search, query, scope: ["sites", workspaceId] })
```

Start `scope` with the table name. Include the workspace and every other input that changes the overall count outside the search and filters that `table.read` returns. Leave out the view, page and sort.

The hook keeps `counts.all` visible across those changes, including zero. Changing or clearing a search or filter hides the count until the new result arrives. The same applies when the scope changes. If the server omits `counts.all`, the hook shows the selected view’s `total` only when the query has real data. The original `getCountLabel` still hides all placeholders.

If the row query’s `total` covers all matches across views, pass `getCount: data => data.total`. If a separate query loads tab counts, pass that result as `query` with `getCount: data => data.all`. The selected count follows the same rules as `counts.all`. Return `undefined` to hide the label.

Pass the full TanStack Query result or forward `dataUpdatedAt` alongside `data` and `isPlaceholderData`. The hook uses this optional timestamp to keep the newest overall count when you return to an older cached page, view or sort. Without it, the hook accepts each result that isn’t a placeholder.

## Local keyboard shortcuts

Import `onModEnter` from `@underpin/ui/shortcuts`. Set `onKeyDown={onModEnter(handleGenerate)}` on `PopoverContent` or `onKeyDown={onModEnter(() => void form.handleSubmit())}` on a form.

Command+Enter on Mac and Ctrl+Enter elsewhere call the innermost handler once, even in a text field. The handler prevents the browser’s default action and stops propagation. It ignores repeats, extra modifiers, text composition and events a child already cancelled. Use `useShortcuts` for global shortcuts.

## Styles

Import the stylesheet once in your Tailwind entry, after Tailwind itself:

```css
@import "tailwindcss";
@import "@underpin/ui/styles.css";
```

The stylesheet carries the design tokens, the `tailwindcss-animate` plugin, the Inter and Geist Mono variable fonts, and a `@source` rule that scans the built components. You do not add the package to your own `@source` list.

A site that uses the tokens but none of the components imports `tokens.css` instead:

```css
@import "tailwindcss";
@import "@underpin/ui/tokens.css";
```

`tokens.css` holds the fonts, the colour, shadow, radius, type and font tokens, the `hover` variant and the base rules (theme switch, text wrapping, border colour, focus ring). It has no `@source` rule, no `tailwindcss-animate` and no component motion, so Tailwind generates CSS only for the classes your own files use. `styles.css` imports `tokens.css` and adds the rest, so never import both. Use `styles.css` as soon as a page renders one component: without it, the component's classes are missing from your CSS.

Every colour is a `light-dark()` pair. Left alone it follows the operating system, and `data-theme="dark"` or `data-theme="light"` on `<html>` forces one. `@underpin/ui/theme` manages that attribute: `useTheme()` returns `[theme, setTheme]` and stores the choice in `localStorage.theme`, and `ThemeSelect` is a ready System, Light and Dark control. To avoid a flash of the wrong scheme, apply the stored theme before first paint:

```html
<script>try{var t=localStorage.theme;if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}</script>
```

## Usage

```tsx
import { Button } from "@underpin/ui/button"
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@underpin/ui/dialog"
import { cn } from "@underpin/ui/variants"
```

Every component under `src/components` is a subpath: `@underpin/ui/<file name>`. The helpers have fixed subpaths: `variants` (`cn`, `variants`, `VariantProps`), `classes`, `interactive`, `slot`, `tone`, `animation`, `icon`, `icons` (the glyphs the components draw), `day`, `shortcuts`, `media`, `time-series`, `chart-curve` and `tokens` (the colour tokens as hex, for code that cannot read CSS).

Components that hold state or render a Base UI part open with `"use client"`. The rest render in a React Server Component as they are.

## License

MIT
