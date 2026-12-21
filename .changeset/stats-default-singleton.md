---
"@underpin/orpc": minor
---

`expectRouterNaming` counts a `stats` path segment as a singleton, so a report path such as `/sites/{site}/stats/pages` passes without `stats` in `singletons`. A product that lists it can remove it.
