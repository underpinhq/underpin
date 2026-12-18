---
"@underpin/ui": minor
---

Breaking: `useDataTableCountLabel` requires `getCount` and no longer reads `counts.all` or `total` on its own. Add `getCount: data => data.counts.all` for a table with view tabs, or `getCount: data => data.total` for a table without them. `UseDataTableCountLabelOptions` now takes the query data type as its parameter.
