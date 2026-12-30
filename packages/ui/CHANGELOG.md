# @underpin/ui

## 3.16.2

### Patch Changes

- The highlight in `SegmentedControl`, `ViewPicker`, `ThemeSelect` and `MenuSegmentedGroup` now matches the chosen option's box exactly. In Firefox, and in browsers older than Chrome 131 or Safari 26, it jumps to a new option instead of gliding. ([83c1f06](https://github.com/underpinhq/underpin/commit/83c1f06ad74aefa886b98420f4f39a651253aa34))

## 3.16.1

### Patch Changes

- `TimeSeriesChart` draws as soon as its data arrives when its code has already loaded, instead of up to 300 ms later. ([1f06ae8](https://github.com/underpinhq/underpin/commit/1f06ae87693a06ac49f5b71a25d45800f4e2c350))

## 3.16.0

### Minor Changes

- `TableFacetFilter` gets a search field above 50 options. It lists the chosen options first and draws only the first 50 others, so a filter with thousands of options opens without freezing the page. Its rows are then listbox options (`role="option"`) in place of menu items. Shorter lists stay as they were. ([ea2e4c9](https://github.com/underpinhq/underpin/commit/ea2e4c9a0621b73e3ef2f8b53e60ec912e39a96d))

  An option takes `textValue`, the text a search matches when its `label` is not a string.

## 3.15.0

### Minor Changes

- `Badge` with `dot` takes its tone in the soft variant again, on the fill and the label. Soft is the default variant, so a dotted badge with no `variant` is tinted too. An outline badge with `dot` stays neutral. ([54eff57](https://github.com/underpinhq/underpin/commit/54eff57ade15cf85563ed692a7bfa7027b2e9412))

## 3.14.2

### Patch Changes

- `BreakdownCardTabs` with `scroll` no longer lets the tab row scroll up and down on a touch screen, and each tab keeps its full 40px touch target inside the row. ([257ad40](https://github.com/underpinhq/underpin/commit/257ad40ba09f5484de41e1bfa853cea1fea18b38))

## 3.14.1

### Patch Changes

- `DialogFooter` buttons keep their width when you tap them in Safari on iPhone. ([83198e0](https://github.com/underpinhq/underpin/commit/83198e0cd2fddecc28f2f2d569e0bd1229c4ab6f))

## 3.14.0

### Minor Changes

- `Checkbox`, `Radio` and `Switch` draw their checked state in one flat brand tone, with the fill reaching the edge instead of sitting inside a darker brand border. ([26c8a6c](https://github.com/underpinhq/underpin/commit/26c8a6cf2fe05f9aea246d763335b44c333b970c))

  `Switch` lifts its knob with the new `shadow-knob`, as soft in dark as in light, so a checked knob no longer draws a dark rim on the brand track. A checked track has no inner shadow.

  `RadioCard` marks the chosen card with the brand edge and the brand's subtle tint instead of a grey fill.

  `Tooltip` renders a label tooltip in the other theme, dark on a light page and light on a dark one, with tighter padding and no shadow. Rich tooltips, including `TooltipPanel variant="rich"`, keep the page's own surface.

  `Badge` with `dot` keeps a neutral shell in the soft and outline variants, so only the dot carries the tone. A solid badge keeps its tone.

  `CodeBlock` has a 1px edge and a thin scrollbar with no track. Pass `copyValue` to show a copy button in its top corner.

## 3.13.1

### Patch Changes

- The segmented `SegmentedControl`, `Tabs` and `MenuSegmentedGroup` draw the chosen option as a key inset 2px in its track, with corners one step smaller than the track's. The key takes the plain edge and the overlay fill, so in dark it sits a step above the card, and the track loses its inner shadow. Each size keeps its height (32, 28 and 24px), so the control still lines up with fields and buttons. `cn` and `variants` now treat `h-control`, `min-h-control` and the other `control` spacing classes as sizes, so a later `h-7` replaces `h-control` instead of sitting beside it. ([d1161e8](https://github.com/underpinhq/underpin/commit/d1161e80aeb33db1b4dfaafd6d8a4250e1e7673d))
- `exports` lists each component by name instead of one `./*` pattern. Import paths stay the same. ([419b155](https://github.com/underpinhq/underpin/commit/419b155a6fef569b3514b5c3bb1033dbf22a9dfb))

## 3.13.0

### Minor Changes

- `DataTableView` takes `hideEmpty`, which leaves a view's tab out of `DataTableViews` and `PagedDataTable` while its count is 0 or still loading. The selected view always keeps its tab. Counts follow the current search and filters, so a search can hide the tab too. ([c8829b1](https://github.com/underpinhq/underpin/commit/c8829b17a76ddf1abb16b33d850ccc441202f6fb))

## 3.12.0

### Minor Changes

- Breaking: `useDataTableCountLabel` requires `getCount` and no longer reads `counts.all` or `total` on its own. Add `getCount: data => data.counts.all` for a table with view tabs, or `getCount: data => data.total` for a table without them. `UseDataTableCountLabelOptions` now takes the query data type as its parameter. ([450f68c](https://github.com/underpinhq/underpin/commit/450f68cc2a8c5931b8f2e25f0defdce8b062a594))

## 3.11.0

### Minor Changes

- `useDataTableCountLabel` accepts `getCount` to read the overall count from a row query or a separate query for tab counts. It still uses `counts.all` by default. ([1fa208e](https://github.com/underpinhq/underpin/commit/1fa208ebc005ef7374b0145535dbc58d6b151533))

## 3.10.1

### Patch Changes

- `useDataTableCountLabel` keeps the latest overall count when you return to an older cached page, view or sort. Pass the full TanStack Query result or include `dataUpdatedAt` in your query adapter. ([bf8dbf1](https://github.com/underpinhq/underpin/commit/bf8dbf178bbf87e6399c26d377121f23b630fff0))

## 3.10.0

### Minor Changes

- `useDataTableCountLabel` from `@underpin/ui/paged-data-table` keeps `counts.all` visible while a new tab, page or sort loads. Pass `{ table, search, query, scope: ["sites", workspaceId] }` to hide the count when the search, filters or scope change. ([6027d07](https://github.com/underpinhq/underpin/commit/6027d07f2ba96dd69df7734f1d6ce81b0a074de4))

## 3.9.1

### Patch Changes

- `TimeSeriesChart` follows the pointer more smoothly on long date ranges and keeps the tooltip in sync with the highlighted date. ([e035558](https://github.com/underpinhq/underpin/commit/e035558474cfcfe8e110441e42bc3fb7912f6c2e))

## 3.9.0

### Minor Changes

- `SectionHeader` and `SectionHeaderTitle` accept an optional `count` beside the title. The header groups numbers with commas, shows zero and leaves strings and custom content unchanged. ([538ec84](https://github.com/underpinhq/underpin/commit/538ec841b3866977baeb58a986f07441af900c2d))

  `createDataTableSearch` now returns `getCountLabel(search, query)`, which uses `data.counts.all` across tabs and falls back to `data.total`. A search or filter changes the label to `1 match` or `42 matches`. Missing and placeholder results return `undefined`.

## 3.8.0

### Minor Changes

- Breaking: Rename `animate` to `pulse` on `Ping`, including conditional uses such as `<Ping pulse={live} />`. ([adcedc9](https://github.com/underpinhq/underpin/commit/adcedc9c76882c1830a1c965796ef3779e785b3a))
- `textareaVariants` from `@underpin/ui/textarea` gives a read-only preview the same styles as `Textarea`. Pass `className` to override individual styles. ([bb3a91f](https://github.com/underpinhq/underpin/commit/bb3a91f49aea0edac15c825b5e58ff85ea25eea2))

### Patch Changes

- `Badge` places static dots closer to the edge and the label. ([aa9c359](https://github.com/underpinhq/underpin/commit/aa9c359f7af81493a6e48cca0470cd7658fafe94))

  `Ping` now reserves twice the dot's diameter for the translucent ring when the dot pulses. The expanding pulse adds no extra space.

## 3.7.0

### Minor Changes

- `onModEnter` from `@underpin/ui/shortcuts` lets a form or popover handle Command+Enter on Mac and Ctrl+Enter elsewhere. Pass `onKeyDown={onModEnter(handleSubmit)}` to run the callback once per press. `ConfirmDialog` now ignores the shortcut during text composition and when a child has already cancelled the event. ([615bb8a](https://github.com/underpinhq/underpin/commit/615bb8a73d4454a5e64a7e2828188968b0223751))

## 3.6.0

### Minor Changes

- Breaking: `otpInputVariants()` no longer returns `group`. Render the boxes and separators directly in the row styled by `slots()`. ([33ba96c](https://github.com/underpinhq/underpin/commit/33ba96c54c1cd849392d2d066ff14728af279734))

  `OtpInput` and `OtpField` now spread the boxes evenly across the available width. Use `className="max-w-72"` on either component to limit the width. `size` still controls height and text size.

## 3.5.0

### Minor Changes

- `UnsavedChangesProvider` from `@underpin/ui/unsaved-changes` asks before leaving a page in TanStack Router, except when only the search string or hash changes. Register each form with `useUnsavedChanges({ when, onDiscard })`. The function from `useGuardedAction()` accepts an optional `onError` handler and logs failures to the console by default. ([5b0372d](https://github.com/underpinhq/underpin/commit/5b0372dbd4b658b19343aaf5db2f47614104cf33))

## 3.4.0

### Minor Changes

- `Callout` accepts an optional `message` string for one paragraph styled with `CalloutText`. Children take precedence when you supply both. ([837e712](https://github.com/underpinhq/underpin/commit/837e712fc70aea6c76913c0a7ed473759b232f05))

  `H5` and `H6` are deprecated and remain available. Use `<Heading size="h5" />` or `<Heading size="h6" />` and keep any explicit `size` or `as` overrides.
- `useClipboard` from `@underpin/ui/clipboard` returns `copy` and `status` for custom controls. Pass `onCopy` and `onCopyError` to handle the result, or set `timeout` to change how long it stays visible (default 2000 milliseconds). ([6d75a46](https://github.com/underpinhq/underpin/commit/6d75a4693a5e4b2f2ba43a4fceeafe195db26560))

  `CopyButton` and `CopyInput` now limit feedback and callbacks to the latest copy attempt, including the fallback that selects text for manual copying in `CopyInput`.
- `FormCard` from `@underpin/ui/form-section` groups settings in a card. `FormDialogBody` from `@underpin/ui/dialog` adds a heading and footer inside your form. It provides Cancel and lets you supply the submit button. ([9e826f3](https://github.com/underpinhq/underpin/commit/9e826f3101af832374ef4ba9f6171fd4b06f6cb2))

  `SettingsList` and `SettingsListRow` from `@underpin/ui/settings-list` keep rows visible during a refresh. Supply empty and error content for the first load.

  `RowAction` from `@underpin/ui/row-action` pairs an icon button or link with a tooltip and an accessible name that identifies the row.
- `useAppForm`, `withFieldGroup` and `withForm` from `@underpin/ui/app-form` register the shared fields and actions and let you reuse groups of fields. These helpers require `@tanstack/react-form` 1.17.0 or newer. Existing registrations from `@underpin/ui/form` still work on earlier 1.x versions. ([283e83d](https://github.com/underpinhq/underpin/commit/283e83d01c90457b4750aba287118351446eef07))

  `useAppForm` runs `validators.onDynamic` on submit and then on every change. You can retry after a server error without editing a field. Pass your own `validationLogic` or `validators.onSubmit` to override either default.

  `AuthForm` from `@underpin/ui/auth-form` wraps your `form` and fields in an `AuthCard` with a `submitLabel` and inline submission errors. The optional `error` disappears on the first submit attempt. Pass `providers`, `secondaryAction`, `captcha` and `footer` to add your own controls and links.
- Use `shadow-resting` for buttons and cards, `shadow-raised` for hovered cards and tooltips, and `shadow-overlay` for menus and dialogs. Cards and dialogs now cast lighter shadows. The previous names still work, and `shadow-well` and `shadow-drawer` keep their existing appearance. ([a53babe](https://github.com/underpinhq/underpin/commit/a53babed0810b66829f0605ee779bc5c81df7936))
- `createDataTableActionsColumn` from `@underpin/ui/data-table` wraps each row’s actions in `TableActionsCell`. The `menu` column has a visually hidden “Actions” heading, aligns to the end and reserves 3.5rem without a loading placeholder. Pass `id`, `meta` or `enableHiding` to change the defaults. ([10c0fb1](https://github.com/underpinhq/underpin/commit/10c0fb113eed2043a1a5dfc93b56f070353a7963))

### Patch Changes

- `Badge` gives small labels more room and uses smaller text on large badges. Icons sit closer to the label, and status dots have room to pulse without moving the text. Medium badges with text alone keep their size. ([b7bf621](https://github.com/underpinhq/underpin/commit/b7bf621cd3b14fb665deac68231ef9be3c705922))
- Keep search values locked in disabled and read-only fields. Align field sizes, button icons and focus rings. ([3eded5a](https://github.com/underpinhq/underpin/commit/3eded5af83c76a5448fa66d1d612731f9e956a63))

  On small screens, keep selection actions reachable in a popover, preserve filter removal and separate adjacent drag targets. Reveal the active tab when navigation changes. Wrap long labels in tooltips and shortcut lists, keep media actions clear of badges and show no bar for a zero value.
- `cn` and `variants` ship less JavaScript when you use them together. `cn` now keeps the font weight when you switch to a custom font family. ([c4b28ac](https://github.com/underpinhq/underpin/commit/c4b28ac52fb26080ea722501fe81d7824c066c99))
- `NotFound` and `DangerZoneCard` now show a description only when you pass `description`. `ShortcutsDialog` no longer tells users to press `?` in apps that may use a different shortcut. ([3518aea](https://github.com/underpinhq/underpin/commit/3518aea2d4f018207492f082dc9b77e36b206799))
- `PerformanceCard` centers custom empty states at the same height as the chart. You can omit the height and alignment classes on `empty`. ([72ca2f0](https://github.com/underpinhq/underpin/commit/72ca2f0a2999d04511f40cc6733daeccf7eab827))

  `TimeSeriesChartSkeleton` and chart errors keep the chart’s height when the page uses a different root font size. You can still set a custom skeleton height with `className`.
- `Checkbox`, `Switch`, `RadioCard` and other components that accept a `className` callback now apply its classes on the first render and as state changes. Returning `undefined` keeps the default styles. ([b500c48](https://github.com/underpinhq/underpin/commit/b500c4805133ea6cc8d6a1f372738a77dbf9e0b0))
- Updated dependencies
  - @underpin/utils@3.8.3

## 3.3.0

### Minor Changes

- Breaking: a `CardHeader` wrapped in a `CardPanel` now gets its padding twice. Set the `CardHeader` directly in the `Card`, and delete any `px-*` or `py-*` you gave it. A block that sets its own inset can use `px-(--card-inset)` to stay on the header's edge. `CardHeader` takes only `size="card"` or `size="panel"` now: `page` and `hero` belong to `SectionHeader`, and no product passed them. ([249352f](https://github.com/underpinhq/underpin/commit/249352f37b58ea6b1fb23804ce10f8f55414fc74))

  `Card` sets one side inset, `--card-inset` (16px, then 20px from `md`), and `CardHeader`, `CardPanel` and `CardFooter` all pad themselves with it, so header, body and footer text line up on phones too. `CardHeader` now pads itself: the card's inset on every side at `size="card"`, and 14px top and bottom at `size="panel"` with a 52px minimum height. Like `CardPanel`, it draws the hairline above it unless it comes first.

## 3.2.0

### Minor Changes

- `RangePicker` takes `size` (`"sm"` or `"md"`, default `"md"`), which sizes the trigger and both arrows. Keep `md` in a page header or toolbar, and pass `sm` in a card header, so the picker matches the small buttons beside it. ([33aea4b](https://github.com/underpinhq/underpin/commit/33aea4b044dde54506e1492906dda4cb26d27f37))

## 3.1.1

### Patch Changes

- `Calendar`, `DatePicker`, `DatePickerTrigger`, `StatStripItem`, `PerformanceCard`, `CoverImageField`, `SelectContent`, `NavButtonSkeleton` and `AuthCardSkeleton` give screen readers better names. Nothing changes on screen. ([65fe203](https://github.com/underpinhq/underpin/commit/65fe203cfa2c7550fd2d382b69e78cfcc30dc854))

  Several accessible names change, so a voice user can say the text they see. A product's tests that find these controls by their old names need updating:

  - `Calendar` names a day in the locale's own full date: "Tuesday, March 10, 2026" in English, where it read "Tuesday, March 10th, 2026". A `labels.labelDayButton` you pass still wins.
  - `DatePickerTrigger` and `DatePicker` add the shown day to an `aria-label`: "Launch date" now reads "Launch date, Mar 20, 2026".
  - `StatStripItem` with `onSelect`, and the items of `PerformanceCard`, are named by all the text they show: "Visitors Up 12% 36,650", where the name was "Visitors 36,650" and the change was its description. A test matching only the label and figure, such as `/^Visitors(?: [^A-Za-z]|$)/`, no longer matches. A `description` still describes the item.
  - `CoverImageField`'s empty target reads "Drop to upload" while a file is dragged over it.

  Elements that had no name get one. `SelectContent`'s list takes its trigger's name. `DatePicker`'s calendar popup is named "Choose a date". `NavButtonSkeleton` is named "Loading…", and `AuthCardSkeleton`'s heading reads "Loading…" instead of being empty.

## 3.1.0

### Minor Changes

- `SideDrawer` takes a `label`, the panel's name for screen readers ("Menu" by default), and renders a close button inside the panel. The button stays hidden until the keyboard focuses it, and lets touch screen reader users leave the drawer. `Shell` names its drawer "Menu". ([9088881](https://github.com/underpinhq/underpin/commit/9088881b9f49e80b2950858514ebb23bc9a8aa62))

### Patch Changes

- `ConfirmDialog` and `ConfirmItemDialog` no longer show a close button in the header. They close only through Cancel, Escape or the action. ([f3b8fb5](https://github.com/underpinhq/underpin/commit/f3b8fb5dd8995474b5c6521cb993c385d086805b))

## 3.0.0

### Major Changes

- Breaking: `Field`, `TextField` and `TextareaField` always show the `counter` at the end of the label's line in the `stack` layout, so the line under the control keeps its full width. `counter.placement` and the `FieldCounterPlacement` type are gone: delete `placement` from a `counter` and any import of `FieldCounterPlacement`. Revinel, Slype and Dirstarter pass neither today. The `rows` layout keeps the counter under the control, and the counter is still read with the field. ([7de412f](https://github.com/underpinhq/underpin/commit/7de412f07041cf896d747f80a1b67321cdc11bb1))

  When a long label wraps, the counter and `trailing` line up with its first line instead of centring against the whole label.

## 2.39.0

### Minor Changes

- Breaking: `Card` no longer takes `divided`. `CardPanel` and `CardFooter` already draw the lines between a card's parts, so the prop drew each line twice. Delete `divided` from the call, and put each block after the first in a `CardPanel`, with `size="none"` for one that sets its own inset, such as a `CardHeader` over a flush `DataTable`. ([a8b618b](https://github.com/underpinhq/underpin/commit/a8b618bdd2f0a0ea5a13765023f02addb1079286))

## 2.38.0

### Minor Changes

- `Field` and the text fields that take `counter` can put the character counter at the end of the label's line: pass `counter={{ limit: 60, placement: "label" }}`. `placement` defaults to `"below"`, the end of the line under the control, and the `rows` layout always uses it. The new `FieldCounterProps` and `FieldCounterPlacement` types describe the prop.

### Patch Changes

- `CommandMenuHint` lays out its content as a centred row, so a small `Badge` passed as an option's `hint` no longer makes its row taller. A plain text hint looks the same.
- `RailBrand` keeps a 12px gap above a hairline that comes straight after it, matching the 12px above the brand. Before, a rail with no switcher or search under the brand drew the hairline flush against it. A rail with a `RailTop` or `RailSearch` under the brand looks the same.

## 2.37.0

### Minor Changes

- `DetailLayout` (`@underpin/ui/detail-layout`) lays out a record's detail page: the main column on the left and a 360px side column on the right from `lg` up. The side column takes `status` (first on a phone, above the main column), `aside` for the other cards and `asideFooter` for the record's ID, Created and Updated as a plain `FactList`. With `sticky`, the side column stays below a sticky page header while it fits the window.

## 2.36.0

### Minor Changes

- `Avatar` (`@underpin/ui/avatar`) is now a finished component: `name`, `src`, `size`, `shape`, `outline`, `inset`, `label` and `fallback`. One size scale serves every avatar: `xs` 16px, `sm` 20, `md` 24 (the default), `lg` 28, `xl` 32, `2xl` 40 and `3xl` 48. `shape` is `circle` (the default) for a person and `square` for a site, workspace, tool or brand, with corners that grow with the box. `outline` draws a hairline edge, on by default for squares only. `inset` pads a logo drawn on transparency. While an image loads, the initials wait 600ms before they show, so a quick photo never flashes them.

  `AvatarGroup` (`@underpin/ui/avatar`) overlaps its avatars, cuts a notch the shape of the next one so the gap shows on any background, and ends in "+N" past `max` (4 by default) or `total`. Its `size` reaches every `Avatar` inside it, and every avatar in a group is a circle, a site's favicon included.

  `NavButton` takes `avatarShape`, `circle` by default. `NavButtonSkeleton` takes it too.

  Breaking: `EntityAvatar` is removed. Use `<Avatar shape="square" inset>` with a size from the scale: its `sm` is `sm`, `md` (36px) is `xl` or `2xl`, `lg` (56px) is `3xl`, and `flush` is the default now. A size set through `className` becomes `size`.

  Breaking: the raw `Avatar`, `AvatarImage` and `AvatarFallback` parts are removed. Pass `src` and `name` to `Avatar` instead.

  Breaking: `FaviconStack` is removed. Use `<AvatarGroup>` holding an `Avatar` per site, which shows each favicon in a circle.

  Breaking: `Favicon` sizes take the avatar scale's names: `sm` (16px) is `xs`, `md` (20px) is `sm`, `lg` stays `lg` and `xl` (40px) is `2xl`. `fill` is removed: use `<Avatar shape="square">` for a logo that fills its square. A `NavButton` in a site or workspace switcher passes `avatarShape="square"` to keep its square avatar.

### Patch Changes

- `@underpin/ui` now depends on `@underpin/utils` for its time constants and small number, array and string helpers instead of keeping its own copies. Nothing it exports changes.

## 2.35.0

### Minor Changes

- `CommandMenu` gets more room: 560px wide, a 48px search line, 32px rows and an 8px list inset, so the glyphs, headings and footer hints line up on one 20px inset and the query starts where the row labels do.
- `text-copy` sets 13px type on an 18px line instead of 20px, in step with the rest of the type scale, so descriptions, callouts, toasts and textareas sit a little tighter. `Favicon` takes `size="xl"`: a 40px tile the icon fills, for places where someone judges the icon itself, such as an upload field.

## 2.34.0

### Minor Changes

- `CommandMenu` takes `error` for a search behind `results` that failed. `true` shows `labels.error` ("Search failed. Try again." by default) and a string shows itself, in the empty line's place, so a failed search no longer reads as "No results". While `error` is set, `results` are hidden, and `loading` still shows "Searching…" during a retry.

### Patch Changes

- A long value in a `FactsCard` row, such as an email or a domain, now cuts off with an ellipsis instead of running past the card's edge. The label keeps its width, and a `CopyFact` keeps its copy button in view.

## 2.33.0

### Minor Changes

- `FactList` is exported from `@underpin/ui/facts-card`, the label and value rows a `FactsCard` holds. With `variant="plain"` it draws them with no card around them, for a record's ID, Created and Updated under a detail page's side column. `CopyFact` truncates a long value inside it.

  `RelativeTime` takes `reading="date"`, which prints the calendar day ("Dec 3, 2026") in place of how long ago, with the full moment still on hover. A server render prints it in UTC.

  `FactsCard` no longer takes `record`, `time` or `renderTime`, and `FactsCardRecord` is gone. Write those rows as a plain `FactList` under the side column instead.

## 2.32.0

### Minor Changes

- `CommandMenu` takes the Underpin UI design: a narrower popup with the Esc hint in its footer, and rows that take a `detail` (quieter text after the label, matched by the query) and `disabled`. The empty list names the query, and `labels.empty` may be a function of it.

  Its parts are exported from `@underpin/ui/command-menu` to build a menu the data cannot describe: `CommandMenuDialog`, `CommandMenuInput`, `CommandMenuList`, `CommandMenuGroup`, `CommandMenuGroupLabel`, `CommandMenuCollection`, `CommandMenuItem` (with `prefix`, `detail` and `suffix`), `CommandMenuHint`, `CommandMenuShortcut`, `CommandMenuEmpty` and `CommandMenuFooter`.

  `Favicon` rounds its 16px and 20px sizes at 4px instead of 6px.

  Breaking: import the data types as `CommandMenuOption` (was `CommandMenuItem`) and `CommandMenuOptionGroup` (was `CommandMenuGroup`).

## 2.31.0

### Minor Changes

- `RailBrand` names the product at the top of the rail: a symbol and a name (`logo`, `name`), or a wordmark alone (`logo` only, 20px tall at most). It links through `render` (`<Link to="/" />`) or `href` as a bare logo that fades under the pointer, and without either it is static text. `end` holds a badge or one small action beside it, outside the link. Import it from `@underpin/ui/shell` and put it first in the `Shell`'s `top`, above the `RailTop`, so an area's rail, which leaves `top` out, opens on its back row with no brand above it.

### Patch Changes

- `RelativeTime` moves its reading only once a minute, in step with every other stamp on the page, so a render of the page around it no longer changes the text, and a stamp under a minute old reads "now".

## 2.30.0

### Minor Changes

- `CharacterCounter` (`@underpin/ui/character-counter`) shows how full a field is ("39 / 60"), counting as `maxLength` does. It turns to the warning tone from `warningAt` (90% of `limit` by default) and to the danger tone past the limit, without stopping the typing. Point the field's `aria-describedby` at its `id`. `TextField` and `TextareaField` in `@underpin/ui/form` take `counter={{ limit: 60 }}` and wire it up.
- `CommandMenu` (`@underpin/ui/command-menu`) is the "Search or jump to…" dialog that `RailSearch` opens, built on Base UI's Autocomplete. It takes `groups` of rows, each a link (`href`, rendered through `renderLink`) or an action (`onSelect`), with an optional icon, hint and shortcut label, and filters them by label and `keywords` as the reader types. `results` adds rows the product finds for `query` (a server search), with `loading` while they arrive. The arrows move through the rows, Enter opens one, and `mod+k` opens the menu from anywhere (`shortcut` changes the key).
- `Shortcut` in `@underpin/ui/shortcuts` takes `container`, the element the shortcut belongs to. A key typed inside an open dialog reaches only the shortcuts whose `container` sits in that dialog, so a control in a sheet (an action in its header) keeps its shortcut there. A shortcut without one stays quiet while a dialog has the focus.

## 2.29.0

### Minor Changes

- A `DataTable` column can start hidden with `meta: { hidden: true }`, and the reader shows it from the Columns menu. With a `storageKey`, the table now saves every choice that differs from a column's default, shown columns included, so a column the reader turned on stays on after a reload. Choices saved by earlier versions still apply. `getDefaultColumnVisibility` and `getColumnVisibilityChoices` from `@underpin/ui/data-table-state` give the starting visibility and the choices to save, and `writeColumnVisibility` saves the choices it is given as they are.

## 2.28.0

### Minor Changes

- `RelativeTime` takes `agoStyle="narrow"`, which cuts the unit to the fewest letters the language allows: "5m ago", "in 9h", "in 12d". The same style works in `formatAgo`, `formatDayAgo` and `formatDaysAway` from `@underpin/ui/day`.

## 2.27.0

### Minor Changes

- New stylesheet entry `@underpin/ui/tokens.css`: the design tokens, fonts, `hover` variant and base rules, without the components. A site that uses the tokens but no component imports it in place of `styles.css`, and Tailwind then generates CSS only for the site's own classes. `styles.css` imports `tokens.css` and produces the same CSS as before.

## 2.26.0

### Minor Changes

- New `OtpInput` (`@underpin/ui/otp-input`) for one-time codes: one slot per character over a single real input, so SMS and password-manager autofill, paste and screen readers work as in a text field. It takes `length` (default 6), `characters` (`"numeric"` or `"alphanumeric"`), `groups` (default two halves for six or more), `onComplete`, `submitOnComplete`, `isPending` and `size`, and drops spaces and dashes from a pasted code. `OtpField` is the form field for it, registered in `fieldComponents`. `formatOtp` from `@underpin/ui/otp` puts the dash back for a server that checks a backup code as issued.

### Patch Changes

- `CopyButton` with a `label` keeps its icon beside the label and centres the pair, so "Copy" no longer sits at the start of a space sized for "Copy failed", also in a stretched button.

## 2.25.0

### Minor Changes

- `SectionHeader` takes `tabs`, a full-width row under the title and actions. A `sticky` header keeps the tabs pinned with the title, with its window-wide hairline under them once the page scrolls.

  `PagedDataTable` takes `tabs="header"` to stop drawing its view tabs while it keeps reading the view for its empty and filtered messages. Draw them in the header with `PagedDataTableTabs` (or `RouterPagedDataTableTabs` from `@underpin/ui/router`), given the table's `table`, `search`, `onSearchChange` and `views`. `usePagedDataTableView` returns the chosen view and `changeView`, which writes a new one and goes back to page 1.
- Rows in Menu, Select, Combobox and Autocomplete are 30px tall instead of 28px, so the labels have more room. Under a finger they stay 32px.

## 2.24.0

### Minor Changes

- `SectionHeader` takes `sticky` (off by default). A `page` header with it stays pinned to the top of the window from `lg` up, inside a `Shell`, and draws a hairline under itself once the page scrolls. While it is pinned, fields reached with Tab or an anchor scroll clear of it, and its height is on the document as `--page-header-height`, so a side column can stick below it. Under `lg` it scrolls with the page as before. `Shell` now clips horizontal overflow from `lg` up, so a part wider than the window no longer adds a horizontal scrollbar there.

## 2.23.0

### Minor Changes

- `TimeSeriesChart` takes `axisEnd`, the instant its date axis runs to when the range goes on past the last bucket. Today at 00:30 then lays out the whole day, and the line stops at the current hour with nothing drawn after it. The buckets past the data are sized by `bucketEnd`. A series of one bucket now draws a dot on each line, where it used to draw nothing.

### Patch Changes

- `SheetContent` and `SideDrawer` cast a softer shadow on the page beside them. The `shadow-drawer` token loses its short dark layer, which read as a hard grey band along the panel's edge, and now works on either side, so `SheetContent` uses it too.
- `StatStrip` lays exactly four stats out two by two on a tablet, from `sm` until the strip becomes one row, with a hairline between the columns and one between the rows. Four stats used to read three and one there, which left the fourth alone on its row. Three, five and six stats keep the three-up layout.

## 2.22.0

### Minor Changes

- `@underpin/ui/icons` exports the glyphs the components draw, such as `CheckIcon`, `ChevronDownIcon` and `CancelIcon`, and six that most apps draw: `DeleteIcon`, `FileIcon`, `KeyIcon`, `LogoutIcon`, `MailIcon` and `SettingsIcon`, so an app draws the same concept with the same glyph and name as the library. An app imports these from the library and names only its other glyphs itself, with `icon` from `@underpin/ui/icon`.

### Patch Changes

- Import each Hugeicons glyph from its own module, so a dev server no longer bundles and parses the whole Hugeicons set on every page load.

## 2.21.1

### Patch Changes

- `EntityAvatar` shows one initial when the avatar is too narrow for two, such as the 20px `size="sm"`. It goes by the avatar's rendered width, so a small avatar enlarged through `className` keeps both letters.

## 2.21.0

### Minor Changes

- `ComboboxSearch` is a new part for the top of a `ComboboxContent`: a borderless search line with a search glyph and a hairline under it, as in a command menu. `ComboboxTrigger` takes `variant="button"`, which drops its field box and chevron and takes the look of the element `render` gives, so `render={<Button />}` opens the list from a button such as "Add tools", with the popup anchored to it. The default `variant="field"` is unchanged. Escape closes that popup and keeps the value.

## 2.20.0

### Minor Changes

- `ComboboxCreateItem` takes a `prefix` that replaces its plus. A `size-*` class on a `ComboboxItem` prefix's icon now sets its size, so `<PlusIcon className="size-3.5" />` needs no `!important`. `ComboboxList` drops its padding while nothing matches, so `ComboboxEmpty` sits in the middle of the popup.

## 2.19.0

### Minor Changes

- `Button` keeps its suffix's width while pending: the spinner no longer takes the suffix's place as the last child, so a `Kbd` suffix stops growing the button by 2px when it starts loading. `TableCell` and `TablePersonCell` take `extras`, a mark drawn 4px after the value (a verified check, a tier badge) that keeps its size while the value truncates.
- `TimeSeriesChart` draws a negative `bar` (a bucket that refunded more than it sold) below the baseline in `outlineColor`, and the bar axis extends below zero in whole grid steps to hold it. The `outline` segment now sits flush with its bar, at the bar's opacity and never under 2px tall. A bucket still running draws its bar and segment as faint fills inside one dashed outline round the whole stack.

## 2.18.0

### Minor Changes

- `CheckboxGroupField` in `@underpin/ui/form` binds a `string[]` field to a list of checkbox rows, each with an optional description and badge. The value keeps the options' order. `fieldComponents` registers it, so a form reaches it as `field.CheckboxGroupField`.
- `Sparkline` takes a second series as bars behind its line, as `TimeSeriesChart` pairs a line with bars. The new `bars` prop takes one value per point of `data`, scaled to its own largest value, and `barColor` sets their colour, `var(--color-chart-2)` by default.
- `TimeSeriesChart` draws the `outline` segment stacked on a bar as a solid red block with a 1px gap above the bar, and its tooltip swatch as a solid square of the same colour. A partial bucket keeps the dashed outline, so the two no longer look alike. The new `outlineColor` prop sets the segment's colour and defaults to `var(--color-danger)`.

## 2.17.0

### Minor Changes

- `ConfirmDialog` is an `alertdialog`: it ignores a press outside, opens on Cancel and confirms on ⌘Enter. Tests that find it by `role="dialog"` should use `alertdialog`.
- `Kbd` takes `keys` (`["mod", "s"]`) and draws them per platform, with spoken names. `DataTable`'s column picker skips columns with no name, such as actions or a select box.
- `TableToolbar` folds its filters into a Filters button on phones, with `activeFilters` and `onClearFilters`. `Input`'s `prefix` also takes an icon.

## 2.16.2

### Patch Changes

- `Pagination` keeps its per-page select on a single page while the total is above the smallest size, since a smaller size would split the rows. A table of 17 rows at 25 a page now offers 10. The page number and its buttons still show only across several pages, and a total at or below the smallest size shows no select.

## 2.16.1

### Patch Changes

- `PagedDataTable` now shows the per-page select in its footer when its `table` was made with `createDataTableSearch({ perPageOptions })`. Picking a size writes `perPage` and goes back to page 1. `createDataTableSearch` returns its `perPageOptions`, and `DataTable` and `Pagination` accept them as a readonly array.

## 2.16.0

### Minor Changes

- Six parts for admin screens. `Sheet`, `SheetContent`, `SheetHeader`, `SheetBody`, `SheetFooter` and `SheetClose` in `@underpin/ui/dialog` open a side panel on the right edge, 480px wide unless `width` says otherwise, built on the dialog, so focus, Escape and the phone's bottom sheet work as a dialog's do. `FaviconStack` (`@underpin/ui/favicon-stack`) draws overlapping favicons with a "+N" count. `SearchPreview` (`@underpin/ui/search-preview`) shows a page as a search result, and `formatSearchUrl` reads a URL as its breadcrumb. `MediaTile` and `MediaAddTile` (`@underpin/ui/media-tile`) draw a gallery field's items, with waiting, uploading and error states, and `CoverImageField` (`@underpin/ui/cover-image-field`) a single cover image at 1.91:1. Two tokens join them for text over a picture: `--color-media-shade` and `--color-media-ink`.
- `Badge` takes `dot` to lead with a 6px status dot in its tone, and `pulse` for a live status. `Ping` takes a `brand` tone. `BulkActionBar` now centres on the content column inside a `Shell` rather than on the viewport, through a `--shell-inset-start` variable that `Shell` sets to its rail's width. Without a shell it centres on the viewport as before.
- `formatAge` from `@underpin/ui/day` reads how long ago an instant was as a bare age in the language's narrowest unit ("now", "14s", "3m", "2h"), for a narrow column of times such as a live activity stream.
- `Input` takes `prefix`: fixed, muted text inside the field's box before the value, such as a site and path before a slug. A click on the prefix focuses the input, and the value starts 2px after it.

  `Button` centres its label with its icon when the button is stretched, and only a button with a `suffix` lets its label fill the row. A content-width button looks the same as before. A stretched button with a prefix and no suffix moves its label from the start to the centre: add `justify-start` to keep it at the start.
- A press is quieter. It keeps the hover look and adds no colour of its own: buttons, nav rows, menu rows, table rows, select and date-picker triggers no longer darken under a press, and a nav row's current page keeps its raised look. A primary or bordered button and a card with one link still drop 1px, and now keep their shadow. Ghost, soft and secondary buttons without a border stay put.

  On a screen without hover, the stylesheet's `hover` variant now matches while the element is held, so a tap shows exactly what a mouse shows. It replaces the 60% opacity every control took under a finger. The `hover:` variant in a product's own classes follows the same rule. `rowPressClasses` stays in `@underpin/ui/classes`, but the table no longer uses it.
- `Trend` takes `hideZero`, which renders nothing for a change that rounds to zero at the trend's `precision`. Without it, such a change still reads `≈0%`. Use it only where a blank cannot be misread, such as a stat that prints its compared figure beside it.

### Patch Changes

- The active underline of `TabsList variant="underline"` now covers the row's hairline instead of sitting on top of it, so the two read as one line. The hairline is drawn as an inset shadow in place of a bottom border, at the same 1px and colour.

## 2.15.2

### Patch Changes

- `EntityAvatar` rounds the corners of an image that fills its square at the `md` and `lg` sizes. The inset moved from the image onto the frame (2px at `md`, 4px at `lg`), and the image takes the frame's radius minus that inset (8px and 10px). Before, the padding sat on the `<img>`, so a photo or a full-bleed logo showed square corners inside the rounded frame. `flush` still draws the image edge to edge, clipped by the frame's radius. The `md` inset is 2px rather than the old 7.5% (2.7px), so the image radius lands on a token.

## 2.15.1

### Patch Changes

- Rail rows now line up with the Underpin UI Figma library. A `NavLink` draws its icon at 16px, 8px in from the row's outer edge, and its label 32px in, border included (it was a 20px box 9px in, with the label 37px in). `NavButton` and `NavButtonShell` start their 20px mark 6px in, so it sits centred on the same icon column, and put the label 32px in as well, in both the `flat` and `outline` variants. A `NavButtonShell` mark now sits in a 20px box, so a 16px icon and a 20px avatar start the label on the same line.

## 2.15.0

### Minor Changes

- `SortableDataTable` takes a new `handleVisibility` prop. The default, `"always"`, keeps a grip on every row. With `"hover"`, a row's grip shows only while the pointer is over the row or something in it has keyboard focus, and the gutter keeps its 28px so the columns stay put. A touch screen, which cannot hover, still shows every grip. The hidden grip stays in the tab order and keeps its name for screen readers.

## 2.14.0

### Minor Changes

- Breaking: `SortableDataTable` no longer takes `activator`. Every sortable table now works one way: the pointer picks up the whole row after it moves 6px, a finger picks it up from the grip after 2px of movement or after a 250ms press anywhere else, a tap or click on the grip opens the row like the rest of it, and the arrow keys on the grip move the row one place. The grip always shows, quieter at rest than under the pointer and on focus, in a gutter the table leaves for it: the first column starts 28px in, the head's included, so names still line up with their column. Remove `activator` from each `SortableDataTable`, and remove any position or size classes from `DataTableDragHandle`, which now places itself in the gutter. `SortableList` takes a new `activator="both"` for the same behaviour in a list of your own.

## 2.13.0

### Minor Changes

- `RailSearch` adds a search row to the rail: a button drawn as a search field, with a label, an optional shortcut (`keys`) and an optional hairline above (`separator`), that opens your command menu from `onClick`. `AreaRailGroup` takes `separator={false}` to leave out the hairline above the group.

## 2.12.0

### Minor Changes

- `Page width="narrow"` centers itself in the content column, so a settings or form page no longer needs `mx-auto` beside it. A narrow page meant to sit against the left edge takes `className="mx-0"`.
- `@underpin/ui/sortable-data-table` ships `SortableDataTable`, a `DataTable` whose rows the reader drags into their own order. It keeps the table's head, columns and row links, takes `noun`, `activator` (`box` picks up the whole row, `handle` only the grip), `disabled` and `onMove`, and draws the lifted copy as a one-row table of the same columns while the row's own box waits as a blank slot. `DataTableDragHandle` places the grip in a column's cell, above the row link. In a `box` table it shows on hover and focus. `DataTable` takes `skeletonRows`, the number of skeleton rows on a first load (5 by default).
- `@underpin/ui/table-columns` ships five grid tracks for a column's `width`:

  - `figureColumn(floor)` sizes a figure, a date or a short state: at least `floor` wide and as wide as its widest cell past that, so it never wraps or truncates.
  - `labelColumn(cap)` sizes a short label: as wide as its longest value up to `cap` (12rem by default), where it truncates, so the name column gets the room it leaves.
  - `shareColumn(share)` sizes a figure in a wide table: as wide as its widest cell plus `share` parts of the spare width (1 by default), so the columns spread out instead of packing against the table's end.
  - `labelShareColumn(floor, share)` sizes a short label in a wide table: `floor` wide plus `share` parts of the spare width, truncating past that. It ignores its content, so the column holds still when data replaces the skeleton rows.
  - `nameColumn(share)` sizes the name column beside `shareColumn` ones: `share` parts of the spare width (3 by default), so the name stays the widest column without taking all of it.

## 2.11.0

### Minor Changes

- `@underpin/ui/breakdown-card-tabs` ships `BreakdownCardTabs`, the small plain tab row a `BreakdownCard` takes as its `actions` to switch views. It wraps from the card's right edge, and `scroll` makes it scroll sideways on a phone instead. `aria-label` names the row, usually with the card's title. Inside `BreakdownPanelContext`, with `useBreakdownPanel()`'s props on the card body, each tab names the body as the panel it switches. `BreakdownCardTab` and `useBreakdownTabProps` tie a tab of your own, such as one that opens a menu, to the same panel.
- `Favicon` takes `fill`, which draws the image over the whole `lg` tile, clipped to its corners, for a logo made to fill its square. A pressed table row takes `bg-fill` in place of `bg-fill-strong`, and a row opened from the keyboard keeps its hover fill under the focus ring. A `StatStrip` in the `track` variant draws a top hairline when it is not the first child of its card, so it sits apart from a card header above it.
- `formatAgo` takes `style: "short"` and `RelativeTime` takes `agoStyle="short"` for the language's abbreviated units ("3 hr. ago"). `formatDayAgo` reads a calendar day against today ("yesterday", "in 2 days"), and `formatDaysAway` gives the bare count ("3 days") for a "… left" figure. `formatAgo` and `RelativeTime` take an instant and throw in development on a bare "YYYY-MM-DD", which would read as UTC midnight.
- `@underpin/ui/sortable` ships `SortableList`, `useSortableItem` and `DragHandle`, which let a reader drag a list or a grid into their own order on dnd-kit. A pointer picks up the whole item or only its grip (`activator`), and a finger picks it up after a long press. From the keyboard, the grip picks the item up with Space or Enter, or moves it one place per arrow key, and a screen reader hears each move. `@dnd-kit/core`, `@dnd-kit/sortable` and `@dnd-kit/utilities` are optional peers, needed only by an app that imports it.

## 2.10.0

### Minor Changes

- `AuthCardSkeleton` takes `mark={false}` to leave out the 40px circle over the title, for a card that loads with no mark or icon, so the content stays put when it loads.

## 2.9.0

### Minor Changes

- Breaking: `ConfirmDialog`, `ConfirmItemDialog` and `DangerRow` take one `confirm` object in place of `confirmText`, `confirmMatch`, `onConfirmTextChange` and `confirmDisabledReason`. The four props are removed. `onConfirm` keeps its signature.

  | Before | After |
  | --- | --- |
  | `confirmText="acme.com"` | `confirm={{ text: "acme.com" }}` |
  | `confirmMatch="loose"` | `confirm={{ text, match: "loose" }}` |
  | `onConfirmTextChange={setTyped}` | `confirm={{ text, onTextChange: setTyped }}` |
  | `confirmDisabledReason={reason}` | `confirm={{ disabledReason: reason }}` |

  On `ConfirmItemDialog`, `confirm.text` is still a string or a function of the item. A conditional typed confirmation becomes `confirm={isUsed ? { text: name } : undefined}`. The new `ConfirmOptions` type describes the object.
- Add `PagedDataTable` (`@underpin/ui/paged-data-table`), a `DataTable` for a list the API pages, kept in the URL. Give it the `createDataTableSearch` result as `table`, the route's `search` and `onSearchChange`, and the page's query (a TanStack Query result whose data is `{ items, total }`, or another shape mapped with the query's `select`). It shows the loading rows, the paged footer from `total`, and a message in place of rows: the error with "Try again" that refetches, "Nothing matches" with "Clear filters" after a search, filter or view, or the `empty` message.

  `views` adds view tabs with a count each, their value in one search param. The first view is the default and stays out of the URL, and a new view goes back to page 1. A view with `narrows` is a filter over the first: its empty list reads as filtered, and "Clear filters" returns to the first view. A view with `narrows: false` is a list of its own: it shows its empty message, and "Clear filters" keeps it. Left out, `narrows` is true for a view with no `empty` of its own. `DataTableViews` is the tabs alone.

  On TanStack Router, `RouterPagedDataTable` from `@underpin/ui/router` fills in `onSearchChange` and opens rows through the router. `@underpin/ui/router` now needs `@tanstack/react-table` installed too.

  ```tsx
  <RouterPagedDataTable
    aria-label="Users"
    columns={COLUMNS}
    table={USER_TABLE_SEARCH}
    search={Route.useSearch()}
    query={users}
    getRowId={user => user.id}
    views={{ param: "status", label: "Account views", options: VIEWS, counts: users.data?.counts }}
    empty={{ icon: <UsersIcon />, title: "No accounts yet" }}
    filtered={{ title: "No account matches", hint: "Try a name, an email or an id." }}
  />
  ```

  On Next.js with nuqs, create the table search with `clearValue: null` and pass `useQueryStates`'s values and setter to `PagedDataTable`. `createDataTableSearch` also returns that `clearValue`, and `TableErrorState` takes a `description`.
- `PerformanceCard` draws its strip from `series` alone. This is a breaking change: the `strip` and `chart` props are removed.

  - A series takes `tooltip`, shown under its item on hover and read to a screen reader as the item's description, and `hintHidden`, which folds its hint line away.
  - The card takes `stripError`, an error with a title, a description and a retry, shown in place of the strip while the figures failed to load. It also takes `isStripLoading`, for figures that load apart from the chart.
  - The charted item is marked as selected whenever the strip has more than one item, also when it is the only chart and so cannot be pressed.
  - `StatStripItem` takes `description`, text for a screen reader alone.

  To move a card off `strip` and `chart`, describe each item of the strip as an entry of `series`, give the entries that can be charted their `chart`, and pass the selected one's `id` as `value`.
- Add an area rail to `Shell`, for an area with its own nav such as settings or an admin panel.

  - `AreaRail` replaces the product's rows: a back row with the area's name, then the area's groups. Pass it as the Shell's `nav` and leave `top` out. `back` is the link element the row renders, so it works with any router. With TanStack Router, write `<Link to="/" activeOptions={{ exact: true }} />`: a link to `/` matches every path by prefix, and without `exact` the back row reads as the current page across the whole area. The phone drawer shows the same rail.
  - The back row's accessible name is "Leave" and the area's name, such as "Leave admin". `backLabel` replaces it, and must contain the area's visible name, so a reader who speaks the word on screen can reach the row (WCAG 2.5.3).
  - `AreaRailGroup` is one group of `NavLink` rows after a hairline, with an optional `label` heading. It needs an `aria-label`.
  - `AreaRailSkeleton` stands in while the groups load. `groups` lists each group's heading and row count.
  - Entering or leaving an area steps the rail on a wide screen. The rail's body drifts 8px and fades out, and the new one drifts in from the other side, while the page beside it swaps at once. Your router starts it as a view transition with the types from `getAreaRailTypes(from, to, findArea)` in `@underpin/ui/view-transition`. It takes the two locations and a function that names a location's area, and answers `false` on the first page, inside one area, under `lg` and without `matchMedia`. With TanStack Router, return it from `defaultViewTransition.types` as `getAreaRailTypes(fromLocation, toLocation, location => findArea(location.pathname))`, and set `defaultViewTransition` only when `hasViewTransitionTypes()` is true. Under reduced motion the rail swaps at once.
  - The Shell's rail body now carries `view-transition-name: shell-rail`, so render one Shell per document. A second one on the page, such as a preview, renames it with `railBodyClassName="[view-transition-name:preview-rail]"`. Rename any element of your own that uses `shell-rail`.
  - `matchesMedia` from `@underpin/ui/media` returns `false` where there is no `matchMedia`, as on the server, instead of throwing.

## 2.8.0

### Minor Changes

- Add two options for a table toolbar whose list loads from a server.

  - `SearchInput` takes `debounce`, in milliseconds. The field shows each key at once and calls `onValueChange` after the typing pauses. Enter, the clear button and an emptied field apply at once. Text an input method is still composing waits until the composition ends. A value changed from outside, such as by Back, replaces the text, while the field's own value coming back, trimmed or not, leaves the text alone. With `useDataTableRoute` or `getProps`, each pause replaces the history entry, so Back skips the partial searches.
  - `TableFacetFilter` takes `multiple={false}` for a field the API filters by one value. Its rows are radios, and a pick replaces the value and closes the menu. Picking the chosen value again calls nothing. `value` and `onValueChange` keep their `string[]` shape.

### Patch Changes

- `useDataTableRoute` accepts a table from `createDataTableSearch({ keys })` with renamed params, such as `{ query: "search" }`, without a type argument. Such a call failed to type check before, so `useDataTableRoute<typeof KEYS>(…)` was needed. That form still compiles.

## 2.7.0

### Minor Changes

- `Combobox` picks several values. Put `multiple` on the root and `ComboboxChips` in the input's place: each value shows as a `ComboboxChip` with its own remove button, ahead of a `ComboboxChipsInput`. Enter toggles the highlighted option, as in any listbox. A comma adds it and never takes a picked one off, and a pasted list split by commas or line breaks adds each term the label of an option in the root's `items` reads, keeping what was typed and any term longer than the input's `maxLength` in the text. Pass `commaAdds={false}` where a value may hold a comma. Backspace in the empty input removes the last chip, and Escape closes the list without clearing the chips. A screen reader hears each value added or removed, in sentences `announcements` on `ComboboxChips` can replace. A chip whose children are not plain text takes a `label` for its remove button, and a read-only field shows no remove buttons. `ComboboxValue` renders the chips of an uncontrolled field.

  `ComboboxCreateItem` offers to create a term nothing matches. The new `@underpin/ui/combobox-create` entry builds that option (`findComboboxCreateOption`), reads its label for the filter (`withComboboxCreateLabel`) and splits the terms to create out of the next value (`splitComboboxCreateValue`). With `creatable` on `ComboboxChipsInput`, pasted terms nothing matches arrive as create options too. `ComboboxFooter` and `ComboboxKeyHint` draw a band of key hints under the list. A `ComboboxItem` with a `suffix` now keeps the suffix at the row's end when the row is selected.

  The `@base-ui/react` peer range rises from `>=1` to `^1.9.0`: the chips field renders Base UI's `Combobox.InputGroup`, which earlier 1.x releases lack, and the package is tested against 1.9.

## 2.6.1

### Patch Changes

- Fix `StatStrip` shrinking every figure to nothing when one of its items is hidden at the current width, such as a `StatStripItem` (or a `PerformanceCard` series) with `className="max-sm:hidden"` on a phone. A hidden item no longer counts toward the fit, and the figures never shrink below half their size.

## 2.6.0

### Minor Changes

- Add the parts that settings and detail pages kept as local copies. Every label is a prop with an English default.

  - `SaveChangesButton` (`@underpin/ui/form`) is a settings form's submit. It stays disabled, with "No changes to save." on hover, until a field differs from its default value, and shows the form's pending state like `SubmitButton`. It is in `formComponents`, so a form hook built from them renders it as `<form.SaveChangesButton />`. Change its text with `children` and the reason with `unchangedReason`.
  - `DangerZoneCard` (`@underpin/ui/danger-zone-card`) is the last card of a settings page, headed "Danger zone". Pass `title`, `description` and `id` to change it.
  - `DangerRow` (`@underpin/ui/danger-row`) is one row of that card: a label, a description and a danger button that opens a `ConfirmDialog`. It takes the dialog's `confirmText`, `confirmMatch`, `onConfirm`, `isPending`, `onError` and labels. Return a promise from `onConfirm` (a `mutateAsync`) and the confirmation closes once it resolves. For an action that returns nothing, pass `open` and `onOpenChange` and close it yourself. `disabledReason` locks the button with a reason, `isLoading` locks it without one, and `onRetry` puts a retry in its place when what it waits for failed to load.
  - `FactsCard` and `CopyFact` (`@underpin/ui/facts-card`) list read-only facts about a record in a detail page's side column. A missing value reads as a dash, and `CopyFact` shows a machine value in mono with a copy button. Pass `record` with the ID, `createdAt` and `updatedAt` to close the card with the ID, Created and Updated, the stamps through `RelativeTime`. `time` sets their `locale`, `timeZone` and `hourCycle` as plain data, so a server component can pass it, and `renderTime` draws each stamp yourself.

  `ConfirmDialog`, `ConfirmItemDialog` and `DangerRow` take three new options. `onConfirm` keeps its signature.

  - `confirmMatch="loose"` accepts the typed text whatever its case and the spaces around it.
  - `onConfirmTextChange` reports the typed text on every change, for a server that checks it again.
  - `confirmDisabledReason` keeps the confirm button locked with that reason, and Enter does not submit, for example until a required field in `children` is filled.

## 2.5.0

### Minor Changes

- Add `PerformanceCard` (`@underpin/ui/performance-card`), the stats card of a dashboard: a strip of figures whose selected one is the series drawn under it, in one card. Pass `series` (each with an `id`, `label`, `value`, `format`, `hint`, `trend`, `className` and the `chart` it draws) and the card renders the strip and switches the chart when a figure is picked. It keeps the selection itself, or follows `value` and `onValueChange`. A selection with no chart behind it falls back to the first series that has one, and with a single chart the figures are not pressable. For figures `series` cannot describe, pass a `strip` of your own and the selected `chart` instead. The card draws the chart's loading skeleton, a dimmed and busy chart while an earlier range is still on screen, your error state when there is nothing to draw, and an empty state. A `header` slot holds your title and range control, and `children` follow the chart.

  Add `Trend` (`@underpin/ui/trend`), the arrow and percentage for a change against a compared period. Use it as a `StatStripItem`'s `trend`, in a table cell or beside any figure. Set `invert` for a figure where down is good, and `precision` to read the change to decimals of a percent. A half rounds away from zero both ways, and a change that is not a finite number renders nothing.

  Add `ZonedTime` (`@underpin/ui/zoned-time`): a short stamp whose hover reads how long ago to the second, then the same instant on UTC, on the `timeZone` you pass and on the reader's clock.

  `RelativeTime` now formats both of its readings when you leave them out: how long ago as its text, and the full moment on `timeZone`'s clock as its tooltip. `tooltip` is optional. A server render prints the full moment, and the browser replaces it with how long ago and reads it again every minute, so a page never shows a reading frozen at build time or when it opened. `hourCycle` sets a 12-hour or 24-hour clock on `RelativeTime`, `ZonedTime` and the formatters. The formatters are exported from `@underpin/ui/day`: `formatAgo`, `formatExactAgo`, `formatMoment` and `formatZonedStamps`.

  `TimeSeriesChart` now loads its chart code on demand, showing `TimeSeriesChartSkeleton` until it arrives. A load that fails shows a retry in the chart's place instead of breaking the page. `aria-label` names the chart for a screen reader where `label` says too little. Import it from `@underpin/ui/time-series-chart` directly and drop any lazy wrapper of your own. Call `loadTimeSeriesChart()` to start loading the code early, for example in a route loader.

  `StatStripItem` takes `loading`, which draws a skeleton in place of the figure and hides the trend.

## 2.4.0

### Minor Changes

- Add `Favicon` (`@underpin/ui/favicon`), a site's icon at the sizes tables and headers use: `sm` (16px) for a list row, `md` (20px) beside a heading, and `lg`, a 28px tile for a table's identity cell or a settings row. Pass the icon's URL as `src`, from your own favicon route or a stored upload, and the site's name or hostname as `name`. The first letter of the name, past a leading `www.`, shows while the icon loads. Without a `name`, the box stays empty while it loads. Pass `fallback` (a globe, say) to show it when the icon fails or there is no `src`. Without one, the letter stays. In dark mode the icon sits on a light plate, so a black icon stays visible. An icon that loads before a server-rendered page hydrates is read as it mounts, so Next.js pages never get stuck on the letter.
- Add five parts that dashboards kept as local copies. None imports a router or a product's logo, and every label is a prop with an English default.

  - `ConfirmDialog` and `ConfirmItemDialog` (`@underpin/ui/confirm-dialog`) ask before a change: a question, its consequence and a button repeating the question. Return a promise from `onConfirm` and the button shows it pending, the dialog ignores Escape, Cancel and a press outside until it settles, and then closes. A rejection keeps the dialog open and reaches `onError`. Pass `confirmText` to make the reader type it before the action unlocks. The field takes focus and starts empty on every opening. Drive the dialog with `open`, or hand it a `trigger`. The dialog is a form, so `children` add fields but never a form of their own. `ConfirmItemDialog` is open while its `item` is set and words its text from that item.
  - `ErrorState` and `TableErrorState` (`@underpin/ui/error-state`) stand in for data that failed to load, with a "Try again" button when you pass `onRetry`. `variant="page"` is the heading and sentence for your router's error boundary, announced as an alert.
  - `NotFound` (`@underpin/ui/not-found`) is the card for a URL no route matches. Pass your router's link to the home page as `action`.
  - `CopySecret` (`@underpin/ui/copy-secret`) is a dialog's body and footer for a secret shown once, such as a new API key, with a copy button and Done.
  - `AuthCard`, `AuthCardSkeleton` and `AuthPage` (`@underpin/ui/auth-card`) lay out a signed-out step: the card with its title, error, providers, form and footer link, on a page with your logo in the band at the top. `AuthPage` renders its column as `<main id="main">`. Pass `render={<div />}` inside a layout that has its own `<main>`.

  `CopyInput` takes `copyLabel`, `copiedLabel`, `failedLabel` and `onCopied` for its copy button, and `CopySecret` passes them through.

## 2.3.0

### Minor Changes

- Add `RangePicker` (`@underpin/ui/range-picker`), the date range control for a stats page's toolbar. Pass your own preset ranges in groups, each with an optional single-key shortcut. The trigger reads the picked preset's label, or the `label` you pass for a range no preset names. Add `previous` and `next` for arrow buttons (and the arrow keys) that step through calendar ranges, each with its tooltip and the reason it is disabled at a bound. Rows you pass as children follow the presets in the menu, such as a comparison or a bucket-size switch.
- Add `BackLink` to `@underpin/ui/section-header`, the chevron link back to a record's list for `SectionHeader`'s `back` slot, and `ActionsMenu` to `@underpin/ui/menu`, the "…" menu of a list row or card (`placement="row"`, the default) or a page header (`placement="page"`, a secondary button). `TableActionsMenu` is now `ActionsMenu` at its row placement.

  Add `@underpin/ui/data-table-search`, which keeps a `DataTable`'s state in the URL without depending on a router. It needs `zod`, a new optional peer dependency. `createDataTableSearch` takes everything that shapes a table's params once: `keys` to rename any of `page`, `perPage`, `sort`, `order` and `query` (`{ query: "search" }`, and it throws when two fields share a name), `perPageOptions` for the page sizes the URL may carry, the default `perPage` and `sort`, `clearValue` for the value that removes a param, and `readFilters` and `writeFilters` to keep the filters in the table's own params. It returns `schema`, a zod object to extend with the table's own params, which drops a value it cannot read rather than failing the route; `read` and `write`, which turn search params into a `DataTableState` and back, leaving the defaults and any page size the table does not offer out of the URL; `hasUnreadablePage`, which tells a route when to redirect away from a page such as `?page=0`; and `getProps`, which returns the table's `state` and `onStateChange` and asks for a replaced history entry while the reader types a search. `DataTableSearch<Keys>` types the result. `read` takes parsed params or raw text and reads `null` as an absent param, and `write` clears a param with `undefined`, which TanStack Router drops. With nuqs, pass `clearValue: null` and hand `useQueryStates`'s values to `read` and `write`'s result to its setter. The factory sorts by one column: `sort` names a column and `order` its direction. `DataTableState`, `DataTableSort` and `DataTableChangeOptions` now live in a module with no react-table types, so this entry works beside any react-table version.

  Add `@underpin/ui/router` for TanStack Router. It needs `@tanstack/react-router`, a new optional peer dependency, and `zod`. `RouterRowLink` is a row link for `DataTable`'s `renderRowLink` that opens and preloads the row's route, keeping its search params and hash. `useDataTableRoute(table, search)` keeps a table described by `createDataTableSearch` in the current route's search params. TanStack Router parses search params as JSON by default, so a hand-typed `?query=1e3` reads as `1000`; the links the table writes itself come back exact.
- Add `Shell` from `@underpin/ui/shell`, the signed-in frame of a dashboard. It draws a skip link, a 224px rail on large screens and `<main>` on the page container. Under `lg` the rail gives way to a sticky bar whose toggle opens the rail's rows and footer in a `SideDrawer`. A plain click on a link in the drawer closes it, but a link that opens elsewhere (a modifier held, a `target` other than `_self`, `download`) does not. A change of `navigationKey` closes it too: pass the router's current URL (TanStack Router's `location.href`, Next.js's `usePathname()`) to close it on any navigation. It also closes when the screen grows past `lg`. `open` and `onOpenChange` control it, for an action that is not a link. `RailTop` holds the rail's switcher and `RailBottom` the user menu's trigger.

  `NavLink` in `@underpin/ui/nav` is a rail row that is a link. It renders an `<a>`, or a router's link passed as `render`, whose own handlers and classes it keeps. It reads `aria-current="page"` for the current page, which `active` sets for a router that does not, such as Next.js's. `count` puts a figure at the row's end and `dot` a status dot, which `pulse` animates.

  `styles.css` adds the `page-container` utility the shell uses: full width, centred, capped at `max-w-7xl`, with `px-4 md:px-6`.

## 2.2.0

### Minor Changes

- Add `TableActionsMenu`, the row's "…" menu for a `TableActionsCell`. `TableMessage` with `kind="error"` takes `onRetry` and draws a "Try again" button, its label set by `retryLabel`. `DataTable` no longer needs `state` and `onStateChange` for a table with nothing to page, sort or search. A paged `DataTable` takes `total: undefined` while no page has arrived: it then draws no band and keeps the page the state asks for, so a failed later page shows its error instead of moving the reader to page 1.

## 2.1.0

### Minor Changes

- A `ButtonGroup` keeps one edge weight in every state. A member answers hover with its fill alone, stays in line with its shadow when pressed and darkens instead, and a disabled member keeps its edge.

  `Button` looks different in two states. A disabled button no longer fades as a whole: its label and icons fade to half strength while its fill and edge stay, it goes flat on its own, and a disabled primary still turns grey. A pressed button darkens one step past its hover fill (`bg-ink/80` for primary, `bg-danger/80` for danger, `bg-fill` for secondary and ghost) as well as dropping 1px on its own. A disabled button no longer takes the hover fill.

  `styles.css` adds two Tailwind variants to every consumer's build: `ui-pressed` (held down, on a control that can run) and `ui-standalone` (not inside a `ButtonGroup`). They are public and may be used in a product's own classes. `ButtonGroup` now sets `data-slot="button-group"`, which `ui-standalone` reads. `Pagination` keeps its rounded ends on a phone.
- Add `DataTable`, which draws the table parts from `@tanstack/react-table` v9 column definitions. `@tanstack/react-table` is a new optional peer dependency. `@underpin/ui/data-table` holds `DataTable` and `DataTableRowLink`, and `@underpin/ui/data-table-state` holds `createDataTableColumnHelper`, the `DataTableState` type and `changeDataTableState`. A column's `meta` sets its `align`, `width`, `priority` and `sortable` (`true`, or `"descending"` for a column that sorts descending first). The state (page, page size, sort, search and filters) is controlled, so an app keeps it in its router's search params. When the table moves a page past the end to the last page, `onStateChange` receives `{ replace: true }`, so the app replaces the history entry. The `pagination` prop takes a paged footer (`{ type: "pages", total }`) or an infinite one (`{ type: "infinite", hasMore, isLoadingMore, onLoadMore }`). Rows can link to their record (`getRowHref`), take a checkbox with Shift ranges and per-row disabling (`enableRowSelection`) that feeds the bulk action bar (`bulkActions`), fade archived records (`isRowInactive`), and keep the columns a reader hides in `localStorage` (`storageKey`). Every label is a prop with an English default. `Pagination` takes `labels` for its words, with the count and the page as functions of their figures (`range`, `rangeShort`, `pageOf`) so a language can order them, `TableCheckboxCell` takes `disabled`, and `TableColumnScope` hands the cells inside it their column's `align` and `priority`.
- A table column takes a third priority, `lowest`, which drops it below a 1152px table, for a table with more columns than a laptop's content column holds. `TableMeterCell` takes a `tone` (`neutral`, `brand`, `warning` or `danger`) for a meter whose state the app knows better than its share does, such as a usage lock or a failed job; without one the bar stays ink and turns warning past 90%. Its `layout="ring"` draws a 14px ring before the figure in place of the bar, for a narrow column whose figure needs the room. The underlined `Tabs` row scrolls sideways when it is wider than its box, so view tabs fit on a phone, and it opens with the active tab in view.
- Add the table system. `@underpin/ui/table` holds `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead` and `TableCell` on a CSS grid with subgrid rows, a `TableRowLink` that opens the record from anywhere on its row, a `list` layout, one cell per column type (identity, number, date, badge, tags, sparkline, meter, country, mono, person, actions, checkbox), column priorities that drop columns as the table narrows, and `TableGroupHeader`, `TableSkeletonRow` and `TableMessage`. `@underpin/ui/table-toolbar` adds `TableToolbar`, `TableFacetFilter` and `TableFilterChip`, and `@underpin/ui/bulk-action-bar` adds `BulkActionBar`. `Pagination` becomes the footer band, with first and last buttons, "Page X of Y", an optional per-page select, a `loading` state and a `format` prop for figures; a single page now keeps its count. `PaginationInfinite` is the band for a list that loads as it scrolls, on `useLoadMore` from `@underpin/ui/load-more`. `Tabs` gains the `underline` variant and `TabsCount`.

### Patch Changes

- Give the trailing inset to the last table cell still shown. When a column with a `priority` drops as the table narrows, the cell before it now keeps the row's 20px end padding. Head and body cells with a priority carry it as `data-priority`.

## 2.0.0

### Major Changes

- First release under the `@underpin` scope, the successor of `@dirstack/ui` 1.15.0. Imports move from `@dirstack/ui/<name>` to `@underpin/ui/<name>`. The release carries every change made since 1.15.0, many of them breaking: removed components, forms on TanStack Form, charts on TanStack Charts, renamed tokens and control sizes, and fonts loaded by the stylesheet. `MIGRATION.md` lists each one with its before and after.
