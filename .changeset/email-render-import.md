---
"@underpin/email": patch
---

`@underpin/email/react` imports `render` from `@react-email/render` instead of the `react-email` root, which also loads its components and CLI. Importing `@underpin/email/react` now takes about 18 ms instead of 190 ms, which every test file that loads it pays under `bun test --isolate` or `--parallel`. `@react-email/render` is now a dependency, so nothing changes in your install.
