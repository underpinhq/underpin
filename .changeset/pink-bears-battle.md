---
"@underpin/ui": minor
---

`SectionHeader` and `SectionHeaderTitle` accept an optional `count` beside the title. The header groups numbers with commas, shows zero and leaves strings and custom content unchanged.

`createDataTableSearch` now returns `getCountLabel(search, query)`. It formats the total as `19,311` or, with a search or filter, `42 matches`. It returns `undefined` for missing or placeholder data.
