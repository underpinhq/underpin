---
"@underpin/config": patch
---

Update the bundled agent skills. `formatting` now follows the repo's import rule before preferring `~/*` aliases, names `get*` and `find*` as the `names` check in `@underpin/checks` does, leaves one-line guards unbraced, allows an empty `catch` only for a degraded mode the product defines, and covers comment cleanup, JSDoc and interface copy. `testing` decides which tests are worth writing instead of asking for full coverage. `commits` amends only commits that no open pull request contains. `dependencies` checks exact pins with taze's `-l` flag.
