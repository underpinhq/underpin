---
"@underpin/utils": patch
---

`getInitials` now applies `limit` to values of two characters or fewer. Before, `getInitials("JD", 1)` returned `"JD"`. It now returns `"J"`.
