---
"@underpin/orpc": minor
---

`expectRouterNaming` counts the `stats` router as a singleton, so a report path such as `/sites/{site}/stats/pages` passes without `stats` in `singletons`. A product that lists it can remove it.
