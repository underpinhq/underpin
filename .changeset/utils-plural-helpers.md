---
"@underpin/utils": minor
---

Add `pluralize` and `formatCount` to the `format` module. `pluralize(count, one, other?)` returns the right form of an English word for a count, such as `pluralize(n, "ad was", "ads were")`. `formatCount(count, one, other?)` adds the count formatted with `formatNumber`, as in "1,204 ads" and "1 ad". Both use English plural rules whatever the reader's locale, so "1.5 ads" stays plural. The plural form defaults to the singular plus "s".
