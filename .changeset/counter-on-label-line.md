---
"@underpin/ui": minor
---

`Field`, `TextField` and `TextareaField` now show the `counter` at the end of the label's line in the `stack` layout, so a field that passes `counter` moves there with no change on your side. The `rows` layout keeps it under the control, and the counter is still read with the field.

`counter.placement` is deprecated and removed in the next major. Until then, `placement: "below"` still keeps a counter under the control.

When a long label wraps, the counter and `trailing` now line up with its first line instead of centring against the whole label.
