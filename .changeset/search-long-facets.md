---
"@underpin/ui": minor
---

`TableFacetFilter` gets a search field above 50 options. It lists the chosen options first and draws only the first 50 others, so a filter with thousands of options opens without freezing the page. Shorter lists look and work as before.

An option takes `textValue`, the text a search matches when its `label` is not a string. `searchLabel`, `searchPlaceholder`, `emptyLabel` and `formatLimited` replace the English text of the search.
