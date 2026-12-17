---
"@underpin/ui": minor
---

`SectionHeader` and `SectionHeaderTitle` accept an optional `count` beside the title. The header groups numbers with commas, shows zero and leaves strings and custom content unchanged.

`createDataTableSearch` now returns `getCountLabel(search, query)`, which uses `data.counts.all` across tabs and falls back to `data.total`. A search or filter changes the label to `1 match` or `42 matches`. Missing and placeholder results return `undefined`.
