---
"@underpin/ui": major
---

Breaking: `Field`, `TextField` and `TextareaField` always show the `counter` at the end of the label's line in the `stack` layout, so the line under the control keeps its full width. `counter.placement` and the `FieldCounterPlacement` type are gone: delete `placement` from a `counter` and any import of `FieldCounterPlacement`. Revinel, Slype and Dirstarter pass neither today. The `rows` layout keeps the counter under the control, and the counter is still read with the field.

When a long label wraps, the counter and `trailing` line up with its first line instead of centring against the whole label.
