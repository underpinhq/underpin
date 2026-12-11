---
"@underpin/ui": minor
---

`Calendar`, `DatePicker`, `DatePickerTrigger`, `StatStripItem`, `PerformanceCard`, `CoverImageField`, `SelectContent`, `NavButtonSkeleton` and `AuthCardSkeleton` give screen readers better names: names that hold the text a control shows, and names for lists, popups and loading states. Nothing changes on screen.

Several accessible names change, so a voice user can say the text they see. A product's tests that find these controls by their old names need updating:

- `Calendar` names a day in the locale's own full date: "Tuesday, March 10, 2026" in English, where it read "Tuesday, March 10th, 2026". A `labels.labelDayButton` you pass still wins.
- `DatePickerTrigger` and `DatePicker` add the shown day to an `aria-label`: "Launch date" now reads "Launch date, Mar 20, 2026". The calendar popup is named by the new `calendarLabel` prop ("Choose a date" by default).
- `StatStripItem` with `onSelect`, and the items of `PerformanceCard`, are named by all the text they show: "Visitors Up 12% 36,650", where the name was "Visitors 36,650" and the change was its description. A test matching only the label and figure, such as `/^Visitors(?: [^A-Za-z]|$)/`, no longer matches. A `description` still describes the item.
- `CoverImageField`'s empty target reads "Drop to upload" while a file is dragged over it.

`SelectContent`'s list takes its trigger's name, so a screen reader no longer announces an unnamed list. `NavButtonSkeleton` and `AuthCardSkeleton` take a `label` ("Loading…" by default), which names the loading button and fills the loading card's heading.
