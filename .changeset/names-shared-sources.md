---
"@underpin/checks": patch
---

The `names` check runs about a third faster. Projects that read the same file now share one parsed copy of it, when their compiler options parse it the same way, and the parser skips JSDoc that cannot change a type, as `tsc` does. On Highseat it took 8.5–10.0 s instead of 12.2–14.1 s locally, and on Slype 3.8 s instead of 5.8 s, with the same verdict for every function.
