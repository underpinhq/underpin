---
"@underpin/ui": minor
---

Breaking: `otpInputVariants()` no longer returns `group`. Render the boxes and separators directly in the row styled by `slots()`.

`OtpInput` and `OtpField` now spread the boxes evenly across the available width. Use `className="max-w-72"` on either component to limit the width. `size` still controls height and text size.
