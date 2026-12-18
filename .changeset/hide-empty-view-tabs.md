---
"@underpin/ui": minor
---

`DataTableView` takes `hideEmpty`, which leaves a view's tab out of `DataTableViews` and `PagedDataTable` while its count is 0 or still loading. The selected view always keeps its tab. Counts follow the current search and filters, so a search can hide the tab too.
