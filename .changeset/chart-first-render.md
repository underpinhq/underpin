---
"@underpin/ui": patch
---

`TimeSeriesChart` draws as soon as its data arrives when its code has already loaded. On a full page load it used to keep its skeleton for about 300 ms longer.
