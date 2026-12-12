---
"@underpin/ui": patch
---

`Checkbox`, `Switch`, `RadioCard` and other components that accept a `className` callback now apply its classes on the first render and as state changes. Returning `undefined` keeps the default styles.
