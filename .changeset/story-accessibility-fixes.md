---
"@underpin/ui": minor
---

`Calendar`, `DatePicker`, `DatePickerTrigger`, `StatStripItem`, `PerformanceCard`, `CoverImageField`, `TableRow`, `DataTable`, `RadioCard`, `SelectContent`, `NavButtonSkeleton` and `AuthCardSkeleton` meet WCAG 2.1 AA in more places: names that hold the text a control shows, text that stays at 4.5:1 contrast, and names for lists, popups and loading states.

Several accessible names change, so a voice user can say the text they see. A product's tests that find these controls by their old names need updating:

- `Calendar` names a day in the locale's own full date: "Tuesday, March 10, 2026" in English, where it read "Tuesday, March 10th, 2026". A `labels.labelDayButton` you pass still wins.
- `DatePickerTrigger` and `DatePicker` add the shown day to an `aria-label`: "Launch date" now reads "Launch date, Mar 20, 2026". The calendar popup is named by the new `calendarLabel` prop ("Choose a date" by default).
- `StatStripItem` with `onSelect`, and the items of `PerformanceCard`, are named by all the text they show: "Visitors Up 12% 36,650", where the name was "Visitors 36,650" and the change was its description. A test matching only the label and figure, such as `/^Visitors(?: [^A-Za-z]|$)/`, no longer matches. A `description` still describes the item.
- `CoverImageField`'s empty target reads "Drop to upload" while a file is dragged over it.

Muted states stay readable at 4.5:1 contrast. A `TableRow` with `inactive` and a `DataTable`'s old rows while the next ones load set their text in the muted ink, turn their badges grey with muted text, and fade their images, icons, meters, avatars and flags, where they faded everything to 50%. A `RadioCard` under a `disabledReason` mutes its text and fades its radio. `CommandMenu`'s item detail and the shortcut on `ConfirmDialog`'s confirm button drop their extra fade.

The stylesheet adds a `ui-graphic` variant that reaches the images, icons, meters, avatars and flags inside an element, the outermost only, and `Badge` carries `data-slot="badge"`. Put `data-slot="flag"` on a flag of your own to fade it in an inactive row, as `TableCountryCell` does.

`SelectContent`'s list takes its trigger's name, so a screen reader no longer announces an unnamed list. `NavButtonSkeleton` and `AuthCardSkeleton` take a `label` ("Loading…" by default), which names the loading button and fills the loading card's heading.
