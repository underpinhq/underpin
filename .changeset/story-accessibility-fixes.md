---
"@underpin/ui": minor
---

Accessibility fixes found by the story tests' axe checks. Each name below now holds the text its control shows, so a voice user can say what they see:

- `Calendar` names a day "Monday, 23 February 2026" instead of "February 23rd". A `labels.labelDayButton` you pass still wins.
- `DatePickerTrigger` and `DatePicker` add the shown date to an `aria-label`: "Launch date, Mar 20, 2026". The calendar popup is named "Choose a date".
- `StatStripItem` with `onSelect`, and the items of `PerformanceCard`, take their name from the text they show (label, trend, figure, hint). A `description` still describes the item.
- `CoverImageField`'s empty target reads "Drop to upload" while a file is dragged over it.

Text in a muted state stays at 4.5:1 contrast: a `TableRow` with `inactive` sets its text in the muted ink instead of fading it, and so do a `DataTable`'s old rows while the next ones load. `CommandMenu`'s item detail and the shortcut on `ConfirmDialog`'s confirm button drop their extra fade.

`SelectContent`'s list takes its trigger's name, so a screen reader no longer announces an unnamed list. A `RadioCard` under a `disabledReason` is marked `aria-disabled` as a whole. `NavButtonSkeleton` is named "Loading…", and `AuthCardSkeleton` takes a `label` ("Loading…" by default) that its heading reads instead of being empty.
