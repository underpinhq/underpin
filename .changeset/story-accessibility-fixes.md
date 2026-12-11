---
"@underpin/ui": patch
---

`Calendar`, `DatePicker`, `DatePickerTrigger`, `StatStripItem`, `PerformanceCard`, `CoverImageField`, `SelectContent`, `NavButtonSkeleton` and `AuthCardSkeleton` give screen readers better names. Nothing changes on screen.

Several accessible names change, so a voice user can say the text they see. A product's tests that find these controls by their old names need updating:

- `Calendar` names a day in the locale's own full date: "Tuesday, March 10, 2026" in English, where it read "Tuesday, March 10th, 2026". A `labels.labelDayButton` you pass still wins.
- `DatePickerTrigger` and `DatePicker` add the shown day to an `aria-label`: "Launch date" now reads "Launch date, Mar 20, 2026".
- `StatStripItem` with `onSelect`, and the items of `PerformanceCard`, are named by all the text they show: "Visitors Up 12% 36,650", where the name was "Visitors 36,650" and the change was its description. A test matching only the label and figure, such as `/^Visitors(?: [^A-Za-z]|$)/`, no longer matches. A `description` still describes the item.
- `CoverImageField`'s empty target reads "Drop to upload" while a file is dragged over it.

Elements that had no name get one. `SelectContent`'s list takes its trigger's name. `DatePicker`'s calendar popup is named "Choose a date". `NavButtonSkeleton` is named "Loading…", and `AuthCardSkeleton`'s heading reads "Loading…" instead of being empty.
