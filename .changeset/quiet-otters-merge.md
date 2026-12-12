---
"@underpin/ui": patch
---

`cn` and `variants` now let bundlers skip the unused helper. Apps that use only one of them can ship less JavaScript.
