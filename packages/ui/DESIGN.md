# Designing with @underpin/ui

The rules every design follows, in Figma and in code. Token, type and class rules live in
[`AGENTS.md`](AGENTS.md) beside this file; this file covers what a screen looks like and how
design work happens.

## Where the designs live

Figma, team "Piotr Kulpinski's team" (Professional plan):

- **Underpin UI** (folder Libraries, `qSk2ZbuEa4iZLQqgqQvuzV`): the published library. Its
  variables and styles mirror `src/tokens.json` (see below). Components mirror `src/components`:
  the controls sit on the Controls page, the rest on the `Components · …` pages. The Foundations
  board sits on the Boards page. Only components that exist in this package belong here.
- **Highseat · App** (folder Highseat, `qpyQM1TLZSe5HuoHR8Kxz8`): every Highseat screen, one
  numbered page per product area (`15 · Auth` to `99 · Proposals`). The components only
  Highseat's `apps/web` has sit on its own `Components · …` pages. It uses the library and has no
  variables or styles of its own.
- **Highseat · Brand** (folder Highseat, `z6UT7EovtJ21S0DdrO9ya3`): the logo and brand assets.
- **Highseat · Icons** (folder Highseat, `D0pHKy5Dw65KSlRZ4iZyPo`): the published icon library,
  one `Icon / <Name>` component per export of `@highseat/icons`. The App and Marketing files use it.
- **Sandbox** folder: explorations and throwaway tests.

Code is the source of truth. A change to a token or a component lands in this package first,
then in the library, then gets published.

## How the library mirrors code

- **Tokens come from one file.** `bun run tokens` writes `src/tokens.json` from `tokens.css`
  and Tailwind's theme: every colour in both themes, every shadow layer, the type scale,
  tracking, radii and spacing. The library takes every value from that file, and nobody types a
  value into Figma by hand.
- **Syncing is one MCP call.** After `bun run tokens`, `bun run figma:sync` in this package
  prints a script for the `use_figma` tool on Underpin UI. It creates, updates and deletes
  variables and styles until they match the file, and returns what it changed. The script
  carries a checksum of its payload and stops before changing anything if a copy altered it.
- **Names follow code by one rule**: the CSS prefix becomes the group. `--color-ink-muted` is
  the variable `color/ink-muted`, `--radius-md` is `radius/md`, `--shadow-resting` is the effect
  style `shadow/resting`. Each variable's code syntax is its CSS name, so Dev Mode shows what the
  code writes.
- **Two collections**: `Color` (Light and Dark modes) and `Scale` (one mode: radius and
  spacing). The `gray/*` steps sit in `Color`, hidden from publishing, so a design reaches a
  step only through the token that names its job, as code does.
- **Shadow styles carry depth only.** An outline is a 1px `border` in code and a 1px inside
  stroke bound to an edge variable in Figma. A surface takes its stroke and its shadow style
  separately, so a state that changes one leaves the other alone.
- **Every component, variable and style has a code twin under the same name**: a component is
  named after its export (`StatStripItem` is "Stat strip item"), a text style after its
  utility (`text/control-medium`). A part takes its parent's name first (`Calendar day button`,
  `Segmented control item`). Toast is named after `toast()`, the call that shows one. The
  `doc/*` text styles, which only the documentation boards use, are the one exception.

## Working in Figma

- **Publishing is manual.** An edit to Underpin UI reaches Highseat · App only after someone
  publishes the library (Assets, Libraries, Publish) and accepts the update in the app file
  (Updates button at the bottom of the left rail, "Show updates for all pages" on, Update all).
  The API can do neither.
- **The MCP budget is 200 calls a day for the whole plan**, shared by every agent and every
  product. Batch the work of one page into one `use_figma` call. Work too big for a few calls
  (rebuilding many screens) goes through a development plugin, which is not metered.
- **One agent per page.** Agents editing the same page overwrite each other without warning;
  only one agent edits the library at a time.
- **Look at the canvas, not an export.** A plugin's `exportAsync` draws semi-transparent
  variable-bound paints solid; `use_figma` screenshots and the app are right.
- Bind every colour, radius, spacing and shadow to a variable or style. A paint bound to a
  variable keeps its resolved Light value as the fallback colour, or Figma renders it black.

## Notes on screens

A screen's notes are Figma's own annotations, not note cards on the canvas. They stay attached
to the layer when it moves or is duplicated, they never show in a screenshot or an export, and
Dev Mode and the `use_figma` tool both read them. Page `16 · Onboarding` is the worked example.

- **Write only what the frame cannot show**: what a click does, what changes the state, what
  stays enabled, what happens off screen (an email, a server check). Leave out what the frame
  already shows, why the design was chosen, and how the code builds it; those belong to the
  frame itself, Linear and the code.
- **Pin a note to the layer it is about.** A note about one control goes on that control, even
  inside an instance. A frame takes one note for the screen as a whole.
- **One shape**: a bold title, then short bullets. A note about a single control may be one
  sentence with no title.
- **Every note has a category**: Interaction (behaviour and state), Content (what the words or
  data must say), Accessibility, or Development (a constraint the build must meet). A note
  whose bullets span two categories becomes two notes.
- **Annotate where a state is not obvious, not everywhere.** A frame named "loading" needs no
  note. A mobile or dark frame takes a note only where it behaves differently from its desktop
  or light twin.
- A board on `99 · Proposals` may keep one note card for its decision log, the options compared
  and the choice made. When the proposal is promoted, its decisions become annotations on the
  promoted screens and the card goes.

## Principles

- Flat, near-neutral, one accent. Colour is rationed: the brand (steel blue, or the accent a
  product sets) on charts and the data drawn like them (the chosen stat's underline), links, the
  ping and checked controls; status colours on deltas, badges and callouts; the focus ring is its
  own fixed blue. Nothing else is coloured. The bars behind breakdown rows are a hint, not a
  chart, so they stay grey.
- The fewest elements that do the job. No decorative gradients, glows, icon-tile grids or
  illustrations. An empty state is a muted icon, a title, a sentence and at most one button.
- Edges are 1px borders in the edge tokens, the ink at a fraction (white in dark), so a line
  takes its tone from what it sits on. Shadows carry depth alone.
  Each control (a field, a button, a switch knob, a checkbox) takes the strong edge and
  darkens to the solid edge under the pointer, except a member of a button group, whose edges its
  neighbours share, so it answers with its fill; a card, a dialog and a divider take the plain
  edge; a menu, a popover, a rich tooltip and a toast take the float edge, plain in light and
  strong in dark, where a shadow barely shows. A label tooltip takes the other theme, dark on a
  light page and light on a dark one, so a hint never reads as a menu. A checked checkbox, radio
  or switch track is one flat brand tone, its fill reaching the edge. A selected row is a grey
  fill. A chosen radio card takes the brand edge and the brand's subtle tint. The chosen
  segment is a key inset 2px in its track, with corners one step smaller than the track's, the
  plain edge and the overlay fill, so in dark it sits a step above the card. A switch's knob is a
  raised key inset 2px in its track. The segmented track and an unchecked switch track are the
  well, a tone below the card in dark, so the key is the lighter part.
  The chosen stat in a strip carries a 2px underline in the first series colour.
- A control that holds a value someone types or picks is a field: an input, a textarea, a
  select, a combobox, a date picker, a search or copy input. Every field takes the field ground,
  the strong edge and no shadow, with its value in ink at 400 and its placeholder muted, so a
  form reads as one column of openings. A control that runs a command is a button, raised; a
  toolbar's period picker is one, since it sits among commands.
- A field whose value sits inside a fixed start, such as a slug after its site and path, shows
  that start as `Input`'s `prefix`: muted text inside the field's box, 2px before the value. A
  click on it focuses the field, and the field draws the ring around both. `prefix` also takes an
  icon, such as a link glyph before a URL.
- A button's label sits with its icon in the middle, also when the button is stretched (a full
  width "Schedule…" in a card). Only a button with a `suffix` lets its label fill the row, so a
  trigger's chevron or a date picker's icon sits at the far edge. A row that reads from the
  start, like a nav row, sets `justify-start`.
- A field that holds several picked values is a combobox in `multiple` mode: each value is an
  outline chip inside the field with its own remove, ahead of the text. Enter toggles the
  highlighted option, a comma only adds it, and a pasted list splits into chips. Backspace in the
  empty text removes the last chip. A term nothing matches
  gets a "Create …" row led by a plus, at the end of the list. A suggested group sits above the
  matches under its own label, a count ends its row in muted tabular figures, and a footer under
  the list names the keys.
- A list opened from a command, such as "Add tools" over a table, keeps the command a button
  and puts the search inside the popup: a borderless line led by a search glyph, with a hairline
  under it, as in a command menu, and the rows below. The popup hangs off the button's end.
- A press is quiet. It keeps the hover look and adds no colour of its own. A raised surface (a
  primary or bordered button, a card with one link) also drops 1px and keeps its shadow. A flat
  control, a row, a menu row and a button group's member do not move. On a touch screen the
  hover look shows while the element is held, through the package's `hover` variant.
- Use `shadow-resting` for buttons, checkboxes and cards. A clickable card moves to
  `shadow-raised` on hover. Rich tooltips use the same level, and a label tooltip has none.
  Menus, popovers, toasts, dialogs, bottom sheets and dragged rows use `shadow-overlay` to
  separate them from the page.
  Three shapes need their own shadows. `shadow-well` falls inside an unchecked switch track.
  `shadow-knob` lifts a switch knob at the same strength in both themes, since a knob sits on
  the brand or the well, never on a dark card.
  `shadow-drawer` spreads evenly along the edge of a full-height side panel.
- A disabled button fades its label and icons to half strength and keeps its fill and edge, so a
  disabled member of a button group still draws its seams; on its own it also goes flat. A
  disabled primary turns grey instead: a grey fill and a muted label.
- Focus is one 2px ring in the focus blue, the same on every control, row, link and cell: drawn
  over the element's own edge, 1px in and 1px out with no gap, so it reads as the edge turning
  blue. On an invalid control the ring is the danger red, so the field an error belongs to stays
  marked while it is being fixed.
- Controls sit on one height scale: 24, 28, 32 (the default) and 36px. Type is Inter, with
  Geist Mono for machine strings (keys, IDs, snippets).
- Search, copy and date fields follow the 28, 32 and 36px input heights. Keep 2px around
  an embedded action. A one-line textarea starts at the same height and grows up to 320px.
  Phone sign-in fields, submit buttons and their loading placeholders use 40px.
- A label toggles its checkbox, switch or radio. Keep help links outside the label.
- Leave 12px at each edge of a narrow viewport around a popover. Wrap long labels in chart
  tooltips and shortcut lists. Keep values and key combinations together where they fit.
  Command results start at 32px, with muted details at full opacity. Toast titles use 13/18.
- Spacing sits on the 4px grid. Every list of figures aligns into columns, and every column of
  figures is tabular-nums.
- Mobile is one column with 16px page padding, and a dialog becomes a bottom sheet. Touch
  targets grow on a coarse pointer: list rows go from 30px to 32px in every menu, select and
  combobox.
- Keep the dashboard's anatomy: the stat strip with the value and "vs" line under it, dashed
  gridlines, revenue bars under the visitors line on two axes, breakdown rows with a bar behind
  the label and fixed numeric columns. The bucket still running (today, this month) draws its
  stretch of the line dashed and its bar as a dashed outline, so a period that has only begun
  never reads as a drop. A refund sits on its net revenue bar as a solid red segment, flush
  with it, with a red swatch in the tooltip; in the running bucket both parts are faint fills inside
  one dashed outline round the whole bar, with no line between them. Dashed means unfinished and nothing
  else. A bucket that refunded more than it sold hangs below zero as a red bar, and the bar axis
  reaches down to it. The strip
  and its chart are one `PerformanceCard`: the selected figure is the series drawn under it,
  and the card's range control is the page's, in its header.

## Component copy

Match the library component’s default content and optional layers to code. Hide unused
descriptions without leaving a gap. Keep action labels, error recovery and warnings about
what people could lose. Check existing overrides when changing a default.

Use one or two sentences in a Figma description to explain when to use the component or how
to choose between variants. Include the export name when it differs. Keep implementation
details in code and replace obsolete notes when a component changes.

## Copy in mocks

Code owns the words, and they change with every release, so a frame never tracks the live copy.
Its copy is representative: the right shape and roughly the right length. Sync layout,
components and states with code, never wording for its own sake. A text layer changes only when
its length or structure changes the layout (a heading that wraps differently, a missing footnote,
a table where the frame has prose), and only as part of design work on that screen.

- Sentence case, plain words, no em dashes.
- Realistic data from the fleet's own sites (OpenAlternative, Dirstarter and similar).
- Money in US dollars with English formatting ("$1,234.56", compact "$9.2K"), every other figure
  in English formatting too ("12.6K", "1.8%"). The app formats in the reader's locale; a mock
  never needs to show that.
- No line ends on a lone word. Code balances wrapping (`text-pretty`, `text-balance`); a mock
  rewrites the line until it wraps evenly.
- Create flows use one set of words: the trigger reads "New X…" when it opens a dialog and "New
  X" when it links to a page, the title "New X", the submit "Create X", the toast "X created".
  Editing is "Edit X", "Save X", "X saved". "Add X" only appends to a list already on screen.

## Recipes

- **Shell**: every signed-in screen sits in `Shell` from `@underpin/ui/shell`. On a large screen
  the 224px rail runs down the left edge: optionally the product's name first (`RailBrand`,
  first in `top`), then the switcher (`RailTop` holding a `NavButton`),
  optionally a `RailSearch` under it (a button drawn as a borderless search field with its
  shortcut, which opens the `CommandMenu` from `@underpin/ui/command-menu`), then groups of `NavLink` rows, each group a `Nav`
  with an optional `NavLabel` and a `NavSeparator` between groups, then the user menu's trigger at the bottom (`RailBottom`). A
  notice sits between the rows and the user row, and only the rows scroll. Under `lg` the rail
  becomes a 48px bar: the drawer toggle, the switcher, then one optional reading at the end (a
  live count). The toggle opens the rows and the bottom row in a drawer under the bar, and any
  navigation closes it (pass the router's URL as `navigationKey`). The
  content is the `page-container` (`max-w-7xl`, `px-4 md:px-6`), 20px from the top and bottom. A
  row's end holds a count ("Review queue 5") or a status dot, never a button.
- **Brand row**: `RailBrand` names the product at the rail's top, a symbol in the rows' 20px
  column and the name on the labels' line, or a wordmark alone (20px tall at most) on the icon
  column. It links home through `render` or `href`, or stays static text without them. A linked
  brand is a bare logo that fades under the pointer, never a filled row: a fill reads as a
  control, and the switcher under it is the control. A brand that opens a menu is a switcher,
  a `NavButton` in a `RailTop`. `end` holds a badge ("Beta", "Admin") or one small action beside
  it, outside the link. It goes first in the Shell's `top`, so an area's rail, which leaves `top`
  out, opens on its back row with no brand above it, and the phone drawer leaves it out as it
  does the switcher. It sits 12px below the rail's top edge, and a hairline straight under it
  (no switcher or search between them) sits 12px below it too.
- **Area rail**: an area with its own nav (settings, an admin panel) passes an `AreaRail` as the
  Shell's `nav` and leaves `top` out, so the switcher leaves the rail. The rail opens with a back
  row: the area's name after a 24px muted chip holding a chevron, the whole row a link (`back`,
  with the router's link as the element, `activeOptions={{ exact: true }}` on a TanStack link
  to `/` so the row never reads as the current page) whose accessible name says where it goes:
  "Leave" and the area's name, or a `backLabel` that contains the name. Each `AreaRailGroup`
  follows a hairline (`separator={false}` drops it), with a `NavLabel` heading when the area
  has more than one. The phone drawer shows the same rail. While the groups load,
  `AreaRailSkeleton` draws the back row's outline and each group's heading over its rows'
  outlines. Entering or leaving the area steps the rail on a wide screen: the old body drifts
  8px and fades out in 150ms, the new one drifts in from 8px the other way and fades in over
  300ms, both on `--ease-out-expo`, leftward on the way in and rightward on the way out. The
  page beside it swaps at once, and a move between two pages of one area leaves the rail still.
  Under reduced motion the swap is instant. The product's router asks `getAreaRailTypes` from
  `@underpin/ui/view-transition` for the types, from the two locations and a function naming
  each one's area; the first page never steps, and neither does the phone drawer, which
  closes as the page changes. One Shell per document: its rail's transition name is unique.
- **Command menu**: `CommandMenu` is the dialog `RailSearch` and ⌘K open: a dropdown menu with a
  search line, the "Command menu" component in Underpin UI. It is 560px wide, pinned near the
  top, and wears a popup's surface (the float edge, the overlay fill, `shadow-overlay`) with a
  dialog's 14px corners. A 48px borderless search line (a spinner in place of the search glyph
  while results load) sits over groups of 32px rows under muted headings, 4px apart. The search
  glyph, the row glyphs, the headings and the footer hints share one 20px inset, and the query
  starts where the row labels do. Each row is a
  16px glyph (a 20px avatar or favicon overhangs its column evenly), the label, an optional
  detail in muted ink at 70%, then a hint or a shortcut. A disabled row fades to half strength.
  The first row stays highlighted as the query changes, so Enter opens something. A plain
  footer strip names the arrows, Enter and Esc; a touch screen has none and gets an X on the
  search line instead. Rows that only the product can find (a server search) come after the
  matches, and an empty list says "No results for “query”" or "Searching…".
  The Figma parts map to exported ones: "Command menu" is `CommandMenuDialog` with
  `CommandMenuInput`, "Command menu group" is `CommandMenuGroup` with `CommandMenuGroupLabel`,
  "Command menu row" is `CommandMenuItem` (its Leading and Trailing slots are `prefix` and
  `suffix`), and "Command menu empty" and "Command menu footer" are `CommandMenuEmpty` and
  `CommandMenuFooter`. `CommandMenu` composes them from data.
- **Page header**: every route opens with one `SectionHeader` at `size="page"`, the "Page header"
  component in Underpin UI. Its parts map one to one: the Back link is the `back` slot (`BackLink`
  from `@underpin/ui/section-header`: 13px, muted, a 14px chevron, the same on every detail page,
  admin included, with the router's link as its `render`), then `title`, `description` and the
  `actions` slot. On desktop the actions sit beside the title block. On a phone (the component's
  `Size=Phone`) they stay on the title line, the description runs the full width under both and
  stops at two lines, and the title drops to 20px. Only the primary action keeps a label. Every
  other action, and every destructive one, goes into a "…" menu after it, on desktop and phone:
  `ActionsMenu` from `@underpin/ui/menu` with `placement="page"`, a secondary icon-only button
  with `MoreIcon`. Settings pages keep a separate button for Help or the API reference.
  Header actions sit 6px apart, like toolbar controls. View controls (range, refresh) never sit
  in the header: they belong to the toolbar. A page with no visible title (the site dashboard)
  starts with its toolbar.
- **Toolbar**: one row under the header, 20px below it. Filter comes first and never moves; the
  filter chips follow it and wrap to a second row when they overflow. The pickers sit at the
  end: range, then compare, then Share. A live list ends with Refresh instead. A page mode
  switch (Revenue's Overview and Customers, User flow's anchor) comes before Filter. Saved
  segments live in the Filter menu, and an applied segment is one chip, holding its filters.
- **Date range**: every stats page picks its range with one `RangePicker`
  (`@underpin/ui/range-picker`), the first of the toolbar's pickers, never in the header. It is a
  secondary button with the calendar icon, the range's name and a chevron, opening a menu of the
  product's preset ranges in groups, each row with its single-key shortcut. A page that steps
  through calendar units adds the previous and next arrows after the label, greyed at a bound.
  The range lives in the URL (`?period=`, `?days=`), so a reload or a shared link opens the same
  view. A custom range and the comparison stay in the product, around the control: a custom
  range is a preset row that opens the product's own panel, anchored to the control.
- **Share menu**: the dashboard's one share control is a secondary "Share" button with
  `ShareIcon`, opening a menu (Share image…, Embed…, Share links…). It replaces the separate
  Embed button. Read-only boards (a share link, the live demo) have none.
- **Phone toolbar**: one row: the range picker fills it, then Filter, then the page's action as
  an icon-only button (Share, Embed, Refresh keeps its label). The comparison and the
  granularity are groups at the end of the range menu (`PeriodPickers`, through `RangePicker`'s
  children). With no filter on, Filter opens the picker; with filters on it shows their count
  and opens a sheet listing the chips, with Add filter, Clear and Done (`FilterBar` with
  `collapse`). The row never grows.
- **Compare control**: every toolbar with deltas uses the same compare picker, a secondary button
  with the compare icon, the name of the comparison it is on ("vs. previous period", off
  included) and a chevron. On a phone it is a group at the end of the range menu. The funnel
  detail pages have none, because nothing on them shows a delta.
- **Key caps**: a shortcut beside a label is a `Kbd` with `keys` (`["mod", "s"]`), drawn per
  platform and spoken in full. `ShortcutKeys` is the same cap for a registered shortcut.
- **Chevrons**: a trigger that opens a menu or a popover ends in the down chevron
  (`ChevronDownIcon`): the range, compare and Sort pickers and card menus. The up-down
  chevron (`ChevronsUpDownIcon`) is for the form `Select`, which picks one value from a list,
  and the sidebar switchers (site, account), which change the whole context. Nothing else.
- **Breakdown rows** are 30px (`h-7.5`) everywhere, the bar behind the label spans the full row,
  numeric columns are tabular-nums at fixed widths. The bar rests on `fill-subtle`. On a row that
  filters on click, hover deepens it to `fill`, and a press keeps it there. No taller rows in
  Details dialogs, reports or lists.
- **Avatars** come from `Avatar` (`@underpin/ui/avatar`), on one scale for every avatar and
  favicon: `xs` 16px, `sm` 20, `md` 24, `lg` 28, `xl` 32, `2xl` 40 and `3xl` 48. A size comes
  from `size`, never from a `className`. A person is a circle, except an avatar that stands alone
  as a header control, which takes the shape and corners of the buttons beside it. A site, workspace, tool or brand is
  a rounded square (`shape="square"`), its corners growing with the box, with a hairline edge so a
  white logo keeps its shape. Initials stand in for a missing image, one letter up to 20px and two
  from 24px. A logo drawn on transparency takes `inset`, so it keeps clear of the edge. A row of
  people or things behind a summary ("used by", a team) is an `AvatarGroup`: up to four
  overlapping circles, each notched where the next one overlaps it, then "+N" for the rest. A
  group never stacks squares: a site's favicon shows in a circle there.
- **Favicons** come from `Favicon` (`@underpin/ui/favicon`), whose sizes take the avatar scale's
  names: bare at 16px (`xs`) in a row or menu item, bare at 20px (`sm`) beside a heading, and on a
  28px `fill` tile (`lg`) in a table's identity cell or a settings row, on a light plate in dark
  mode. Where someone judges the icon itself (an upload field, a review of a changed icon), `2xl`
  draws it over a whole 40px tile with the 10px corners of the library's other 40px tiles. The
  product passes the image's URL. The first letter of the site's name stands in while the icon
  loads. When it fails, the product's own glyph takes its place, or the letter stays. A site's
  own avatar beside its name in a switcher or a card is a square `Avatar`.
- **Search previews**: a page with its own meta fields (a category, a tag, a post, a tool) shows
  them as a search result with `SearchPreview` (`@underpin/ui/search-preview`), the last card of
  the form: the site, the URL as a breadcrumb, the title cut after one line and the description
  after two.
- **Media fields**: a gallery is a grid of `MediaTile`s (16:9, 4 columns with an 8px gap, 2 on a
  phone) ending in a `MediaAddTile`, which is the whole field while it is empty
  (`@underpin/ui/media-tile`). A tile that is not ready veils its preview with its status, an
  error says why and offers Retry, and its actions (one secondary `xs` menu button) show on hover
  and focus, always on touch. A single cover image is a `CoverImageField`
  (`@underpin/ui/cover-image-field`) at the 1.91:1 social card ratio, inside a `Field` that draws
  its label and hint. Uploading stays in the product.
- **Character counter**: a field with a length to keep to (a meta title, a description) ends its
  label's line with "39 / 60" in 12px tabular figures, muted, turning to the warning ink at 90%
  of the limit and the danger ink past it. Typing past the limit is allowed; the form's
  validation decides whether it saves. `counter` on `TextField` and `TextareaField` draws it.
  In `stack` it sits in the Figma `Field`'s `Trailing` slot, on the baseline of the label's first
  line, so the hint under the control keeps the full width. In `rows` it ends the line under the
  control. There is no option to move it.
- **Card inset**: a `Card` sets one side inset, `--card-inset` (16px, then 20px from `md`), and
  its parts pad themselves with it, so header, body and footer text share one left edge.
  `CardHeader` sits directly in the `Card` and pads itself: the card's inset on every side at
  `size="card"`, and 14px top and bottom at `size="panel"`, with a 52px minimum height so a
  header with no actions is as tall as one holding a `sm` control. Never wrap it in a
  `CardPanel` or give it `px-*` or `py-*`. A block that sets its own inset uses
  `px-(--card-inset)` to stay on the same edge.
- **Card hairlines** belong to the card's parts. `CardPanel` and `CardHeader` draw the line
  above them (none on the first), `CardFooter` draws its own, and `FormSection` draws the lines between its header,
  rows and footer. Never add `divide-y` or a border to a `Card` or a part to separate them: the
  line is drawn twice. A block with no panel of its own, such as a flush `DataTable` under a
  `CardHeader`, goes in `<CardPanel size="none">`, which draws the line above it. A run of
  `DetailRow`s goes in a `FormSection` set directly in the `Card`, not in a `CardPanel`, whose
  padding would double the section's inset.
- **Card footers** are a fixed band: hairline above, one `text-xs/5` line, the Details link at
  the start and any note at the end. In loading, error and empty states the band keeps its
  height (the Details link is laid out but invisible).
- **Details dialogs** have a search field under the header, then the column names, then rows.
  The footer band holds "Download CSV" at the start and Done at the end; the phone sheet has no
  footer.
- **Side panels**: a record reviewed or edited without leaving its list (a report, a submission)
  opens in a `Sheet` from `@underpin/ui/dialog`: a dialog in the shape of a panel on the right
  edge, 480px wide unless `SheetContent`'s `width` sets another (400 to 640), with `SheetHeader` (title, a one-line description, any `actions` such as previous and
  next, then close), a scrolling `SheetBody` and a `SheetFooter` of small buttons, primary last.
  On a phone it is the dialog's bottom sheet.
- **Dialog footers** are a band on every dialog with actions: hairline above, buttons at the
  end, secondary then primary. A destructive dialog puts the danger button in the primary slot.
  On a phone sheet the buttons go full width and stack in reading order, primary nearest the
  thumb. Place `FormDialogBody` inside the form to group its heading, fields and footer.
  The caller supplies the submit button and handles submission.
- **Settings pages** use a column of `FormCard`s with `DetailRow`s at `density="form"`.
  For a custom outer card, place `FormSection` directly inside `Card`.
  A card that edits what is saved renders its section as the form and ends
  in `<form.SaveChangesButton />` on the footer band: it reads "Save changes" and stays
  disabled, with "No changes to save." on hover, until a field differs from what is saved.
  The page's last card is the `DangerZoneCard` (`@underpin/ui/danger-zone-card`), one
  `DangerRow` (`@underpin/ui/danger-row`) per action nothing brings back. A row's secondary
  danger button opens a `ConfirmDialog`, which asks for the object's name when `confirm.text`
  is set. It is an `alertdialog` that opens on Cancel and closes only through Cancel, Escape or
  the action. ⌘Enter confirms. The card itself stays neutral: only the buttons are red.
- **Settings lists** use `SettingsList` with one `SettingsListRow` per item. Keep the rows
  visible during refreshes. Use `RowAction` for a single icon button or link. Give the
  tooltip a short verb and include the item name in the accessible label.
- **API keys** use a centred column up to 768px wide. Name the workspace in the
  `SectionHeader` description, for example “Manage API keys for Acme.” Keep “API reference”
  and “New key…” on the right in every state so the table stays in place. Disable “New key…”
  while loading or after an error. Shorten “API reference” to “Docs” on a phone. At 320px,
  keep the book icon and an accessible name.
  See the [Storybook example](src/recipes/api-keys.stories.tsx) and
  [API keys in Revinel](https://www.figma.com/design/njQTeFj9ZmKyPvQ5ee50Lz/Revinel-App?node-id=4-8615).
  - Use a `DataTable` with identity rows. Under Name, put the prefix in monospace below the
    name. Add a 28px key tile on desktop. Give Created `meta.priority: "medium"`. Keep Last
    used visible and show “Never” for an unused key. End each row with a small secondary
    “Revoke” button in a `TableCell` so it stays visible. Include the key name in its accessible label.
  - Keep the column headings at every width, including above skeletons and a `TableMessage`.
    Give errors a retry action. When there are no keys, show only the key icon, “No API keys
    yet” and “Use a separate key for each integration.”
  - Ask for Name in a `FormDialogBody`. On success, replace the form with `<CopySecret replacing />`
    in the same `Dialog`. Focus the copy field to select the full key. Show the key only
    in this view. Ignore outside clicks and swipes so users can’t dismiss the key by
    accident. Hide the close button and sheet handle. “Done” closes the dialog.
  - Confirm revocation with the key name, prefix and what will stop working. For long names,
    use `ConfirmDialog` with a `wrap-anywhere` span in the title. `useDialogValue` keeps the
    name and prefix visible as the dialog closes.
  - Each app decides who can manage keys, which scopes and site restrictions apply, when keys
    expire and whether revoked keys stay in the table.
- **Detail pages** put the record's main lists on the left and a 360px side column on the
  right, from `lg` up, through `DetailLayout` (`@underpin/ui/detail-layout`). Its `status` slot
  holds the record's state card, which leads the side column and comes first on a phone. The
  other cards go in `aside` and follow the main column on a phone. With `sticky`, the side
  column stays below the page header while it fits the window. The side column is a stack of
  `FactsCard`s (`@underpin/ui/facts-card`):
  compact label and value rows, a missing value as a dash, a long value cut off with an
  ellipsis, and a machine value in `CopyFact` (mono, with copy). The record's ID, Created and Updated close the side column, in
  the `asideFooter` slot under its last card, as a `FactList` with `variant="plain"`: plain rows with no card around them, inset
  to line up with the cards' content. The ID is a `CopyFact`, Created reads as a date
  (`RelativeTime` with `reading="date"`) and Updated as how long ago (`RelativeTime`), both
  with the full moment on hover. A product with its own clocks puts its own stamps in those
  rows.
- **Timestamps** that must stay short on the page use `RelativeTime` from
  `@underpin/ui/relative-time`: the short reading in a `<time>`, the exact moment on hover. The
  hover is one line with the full date, or how long ago above one row per clock (a mono badge
  naming the zone, the date, the time). It formats both readings itself through
  `@underpin/ui/day` unless the caller passes its own. `ZonedTime` is the version with every
  clock: how long ago to the second, then UTC, the page's own zone and the reader's.
- `Badge` sizes `sm`, `md` and `lg` are 18, 20 and 24px tall. Their labels use `text-2xs`,
  `text-xs` and `text-copy` with 5, 6 and 8px of padding inside the 1px border. A prefix or
  suffix icon is 12, 14 or 16px wide. Leave 3, 3 or 4px between it and the label and reduce
  the padding on its side by 2px. A dot uses the same gaps and the full padding. Measure
  from the edge of the ring when the dot pulses.
- `Ping` draws a 6, 8 or 10px dot at `sm`, `md` or `lg`. With `pulse`, the translucent ring
  takes 12, 16 or 20px. The expanding pulse extends beyond the ring without moving nearby text.
- **A record's status** (Published, Scheduled, Draft, Failed) is an outline `Badge` with `dot`:
  a 6px dot in the badge's tone before the label, at every badge size. The outline badge itself
  stays neutral, so a column of statuses reads from the dots. A soft badge with `dot` takes the
  tone on its fill and label too, for a product that wants tinted statuses. On a `NavLink`, pass
  the tone to `dot` because the link has no tone of its own. Add `pulse` to either component when
  the status shows live activity. The brand tone is for a state the product owns (Featured, the
  current plan), never for success. A dot alone, with no label, is a `Ping`.
- **A change against a compared period** is a `Trend`: an arrow and the unsigned figure,
  green when the move is good and red when it is bad, an "about equal" glyph in the full ink
  for none. It sits at the end of a stat's label row, in a table cell, or beside any figure.
- **Chart tooltip notes** are one line each, truncated with an ellipsis; at most two notes, then
  "and N more".

## Tables

The parts live in `@underpin/ui/table`, the toolbar in `@underpin/ui/table-toolbar`, the
footer band in `@underpin/ui/pagination` and the selection bar in
`@underpin/ui/bulk-action-bar`. Figma has one component per part on `Components · Tables`, each
description naming its code part.

- **Table, list or `BarList`.** A table holds records a reader compares across named columns:
  sites, users, invoices, API keys. A list (`layout="list"`) holds records with no column names,
  where each row reads on its own, such as members. A `BarList` holds one figure per label,
  ranked, with a bar behind it: the dashboard's breakdowns. Never a table for a ranking, never
  a bar list for records.
- **Grid, not table layout.** `Table` sets one grid template from its `columns`, and the header
  and every row take it as a subgrid. A row is a positioned box, so a `TableRowLink` on the name
  stretches over the whole row, in Safari too. The checkbox, the menu and any other control in a
  row sit above that link (`relative z-10`).
- **Row menu.** `TableActionsMenu` in a `TableActionsCell`: a ghost, small, muted "…" trigger
  that grows to 40px on a touch screen, opening a menu aligned to the row's end. Its `label`
  names both the trigger and the menu ("Actions for figma.com"). A card or a list row outside a
  table takes the same menu as `ActionsMenu` (its default `row` placement).
- **Row sizes.** Compact is 32px (a feed, a dense list), default 44px (one line), identity 52px
  (a name with a muted line under it). A skeleton row takes the size of the rows it stands in for.
  A draggable compact row grows to 44px on touch screens. Keep each drag target inside its row.
  A standalone grip has a 24px box with a 32 by 36px touch target.
- **Alignment.** In cards, start the first visible column, skeleton and footer 16px from the
  edge on phones and 20px on desktop. Add the drag gutter after that inset. A sortable heading
  has a 36px target and reserves the arrow's space before sorting.
- **Lines.** The header is 40px on the surface, with one line under it in the card's edge
  colour. Rows part with the subtle edge, and the first row draws none, so two lines never
  stack. An empty, loading or error body keeps the header and its line.
- **Hover.** Only a row that opens something takes the hover fill (the canvas). A row with no
  link keeps its background, and only its menu answers. A selected row keeps the subtle fill.
- **Columns that give way.** A column with `priority: "medium"` drops below a 672px table, one
  with `"low"` below 896px and one with `"lowest"` below 1152px. Pass the same priority to the
  column's head and cells; a `DataTable` column takes it as `meta.priority`. The name column
  never drops: pick the priorities so the fixed columns still shown at each width leave it room.
  To drop a secondary column or a row's actions on a phone, give it `priority: "medium"`.
- **States.** Five skeleton rows on a first load. While a later page loads, keep the old rows
  and dim them. `TableMessage` replaces the rows: `empty` with the create action, `filtered`
  with a way to clear the filters, `error` with a retry. An `error` given `onRetry` draws the
  "Try again" button itself (secondary, small, a refresh icon), its label a prop.
- **Footer modes.** Paged: the `Pagination` band, "Showing 26–50 of 1,204", an optional per-page
  select, "Page 2 of 49" and the joined first, previous, next and last buttons. A single page keeps
  the count and drops the page and its buttons. It keeps the per-page select while the total is
  above the smallest size, since a smaller size would split the rows (17 rows at 25 a page still
  offer 10), and drops it at or below that size. Infinite: `PaginationInfinite`, the count, then
  "Loading more…" while the next batch loads and "End of list" at the end. A table that shows
  everything at once (the sites list) has no band.
- **Which footer.** Page a table a reader works through and returns to a place in (admin
  lists, reports). Load as it scrolls when the newest rows matter most and a reader rarely goes
  far (an event feed).
- **Toolbar.** Search first (200px), then a `TableFacetFilter` for each of the two or three
  common fields, the Filter button and its `TableFilterChip`s, which wrap. The sort and column
  pickers sit at the end. Page actions stay in the page header. A search that loads the list
  from a server takes `SearchInput`'s `debounce`. A field the API filters by one value takes
  `multiple={false}` on its facet, so a pick replaces the value rather than adding one the
  API drops. Above 50 options a facet's menu gains a search field, lists the chosen options
  first and draws only the first 50 others, with a note of how many exist. Give an option whose
  `label` is not a string a `textValue` to search by. On a phone the filters fold into one
  Filters button that opens a sheet.
- **Views and selection.** Fixed views sit above the toolbar as `Tabs` with
  `variant="underline"`, each with a `TabsCount`. While rows are selected, `BulkActionBar`
  floats at the bottom centre and owns the selection count. Inside a `Shell` it centres on the
  content column, past the rail, through the `--shell-inset-start` the shell sets. A selection
  covers the current page. When the actions outgrow the bar, keep the count and clear button
  visible and put the actions in a popover. A long filter value gives way before its remove button.
  Reveal the selected tab when the route changes. Fade only the edges that hide more tabs.
- **`DataTable`.** `@underpin/ui/data-table` draws these parts from react-table v9 column
  definitions (an optional peer), so an app writes columns, not markup. Build them with
  `createDataTableColumnHelper` from `@underpin/ui/data-table-state`: each column's `meta` holds
  its `align`, `width`, `priority` and `sortable` (`true` sorts ascending first, `"descending"`
  descending first), and its `cell` returns one of the cell parts, which reads the align and
  priority from the meta. `@underpin/ui/table-columns` sizes a column to its content:
  `figureColumn(floor)` for a figure, a date or a short state, which never wraps, and
  `labelColumn(cap)` for a short label, which truncates past the cap and leaves the rest of
  its room to the name column but changes width as the rows load. In a wide table whose figures
  should spread out, they take `shareColumn()`, short labels `labelShareColumn(floor)`, and the
  name column `nameColumn()`, which split the spare width 1 to 3. The state (page, page size,
  sort, search, filters) is controlled: the
  package never reads the URL, and each app keeps it in its router's search params.
  `changeDataTableState` applies the paging rules (a new sort, search, filter or page size goes
  back to page 1), and the table moves a page past the end to the last page, with
  `{ replace: true }` so the adapter replaces the history entry. While `total` is undefined (no page has arrived,
  or the page failed) the table draws no band and moves no page, so a failed page keeps its error
  where the reader is. A short table with nothing to page, sort or search leaves out `state` and
  `onStateChange`. The `pagination` prop picks the footer: `{ type: "pages", total }` or
  `{ type: "infinite", hasMore, isLoadingMore, onLoadMore }`. `getRowHref` makes rows open their record
  through `DataTableRowLink` in the name cell, `enableRowSelection` adds the checkbox column
  (Shift selects a range, a function disables rows), `bulkActions` fills the bar and
  `isRowInactive` fades archived records. With a `storageKey`, the column picker the toolbar
  receives remembers its choice in `localStorage`, and lists only columns with a `meta.label` or
  a text header. Every label is a prop with an English default.
- **Rows in the reader's order.** `SortableDataTable` from `@underpin/ui/sortable-data-table` is a
  `DataTable` whose rows drag into a new order, with the same head, columns and row links. The
  name cell places the grip with `DataTableDragHandle`: in the cell's left gutter for a `box`
  table, where the pointer picks up the whole row and the grip shows on hover for the keyboard,
  or before the leading mark for a `handle` table, where only the grip picks a row up. The
  lifted copy is a one-row table of the same columns. It lives apart from `DataTable` so a table
  that never sorts never loads the drag library.
- **State in the URL.** `@underpin/ui/data-table-search` keeps a table's state in search params with
  no router. One `createDataTableSearch` call per table takes the param names (`keys`, which may not
  repeat), the page sizes (`perPageOptions`), the default `perPage` and `sort`, `clearValue`, and
  `readFilters` and `writeFilters`, which map the filters onto the table's own params. It returns
  `schema` (zod, an optional peer; `.extend()` it with a view or a facet), `read` and `write`, which
  leave the defaults and any page size not offered out of the URL, `hasUnreadablePage` for the
  route's redirect, `perPageOptions` as given, and `getProps`, the table's `state` and
  `onStateChange`, which replaces the history entry while the reader types a search. It sorts by one
  column, a `sort` param and an `order` beside it, so a table that sorts by several columns keeps
  its own params. `read` takes raw text and reads `null` as an absent param. `write` clears a param
  with `undefined`, which TanStack Router drops. nuqs skips `undefined` and clears only on `null`,
  so a Next.js app on nuqs passes `clearValue: null`, hands `useQueryStates`'s values to `read`, and
  `write`'s result to its setter. On TanStack Router, `@underpin/ui/router` (which needs
  `@tanstack/react-router`, `@tanstack/react-table` and zod) adds `useDataTableRoute(table, search)`
  and `RouterRowLink` for `renderRowLink`, which opens a row in place and preloads it. The router
  parses search params as JSON, so hand-typed text such as `1e3` can come back changed; the links
  the table writes come back exact.
- **A paged list.** `PagedDataTable` (`@underpin/ui/paged-data-table`) is the recipe above in one
  part, for a list the API pages. It takes the `createDataTableSearch` result as `table`, the
  route's `search` and `onSearchChange`, and the page's `query` (a TanStack Query result whose data
  is `{ items, total }`; another shape maps onto it with the query's `select`). It shows skeleton
  rows on the first load, dims the old rows on placeholder data, and builds the paged footer from
  `total`, with a per-page select when the search has `perPageOptions`. A new page size goes back to
  page 1. With no rows it says why: the page failed (`error`, with "Try again" that refetches), a
  search, filter or view matches nothing (`filtered`, with "Clear filters"), or the list is `empty`.
  `views` adds the view tabs above the `toolbar`, each with its count, their value in the search
  param `param`. The first view is the default and stays out of the URL, and a new view goes back to
  page 1. A view's `narrows` says what it is. A view that narrows is a filter over the first
  ("Staff" within "All"): its empty list reads as filtered, and "Clear filters" returns to the first
  view. A view that does not narrow is a list of its own ("Churned" beside "Active"): its empty list
  shows the `empty` message, with the view's own `empty` parts over the table's, and "Clear filters"
  clears the search and filters but keeps the view. Left out, `narrows` is true for a view with no
  `empty` of its own. `hideEmpty` suits a queue such as "Reported" that is usually empty: its tab
  stays out while its count is 0 or loading, unless it is the selected view. The counts follow the
  search and filters, so a search can hide the tab. `DataTableViews` is the tabs alone. On TanStack
  Router, `RouterPagedDataTable` from `@underpin/ui/router` fills in `onSearchChange` and opens rows
  through `RouterRowLink`:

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
    toolbar={({ state, setState }) => <TableToolbar search={<SearchInput … />} />}
  />
  ```

## Icons

Hugeicons at stroke 1.75 in their 24px grid: 16px in rows and menus. Buttons and their loading
indicators use 12, 14, 14 and 16px from xs through lg unless the caller sets a size. The
stroke scales with the icon, so a Figma icon draws about 1.17px at 16px and 1.02px at 14px.
`bun .docs/design/hugesvg.mjs Settings02Icon Add01Icon` (from the Highseat repo root) prints the SVGs for
a design file. Code imports them from `@highseat/icons`, and the Highseat · Icons library
(`D0pHKy5Dw65KSlRZ4iZyPo`) holds one `Icon / <Name>` component per export: `Icon / Funnel` is
`FunnelIcon`. A new glyph goes into both together.
