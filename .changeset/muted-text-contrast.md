---
"@underpin/ui": patch
---

`TableRow`, `TableMonoCell`, `DataTable`, `RadioCard`, `CommandMenu` and `ConfirmDialog` keep their muted text readable at 4.5:1 contrast. A `TableRow` with `inactive`, its `TableMonoCell` value, and a `DataTable`'s old rows while the next ones load set their text in the muted ink, where they faded to 50%. A `RadioCard` under a `disabledReason` mutes its text and fades only its radio, where the whole card faded. `CommandMenu`'s item detail and the shortcut on `ConfirmDialog`'s confirm button drop their extra fade.
