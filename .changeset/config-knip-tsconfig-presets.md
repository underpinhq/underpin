---
"@underpin/config": minor
---

Add a Knip preset and TypeScript bases for Bun workspace monorepos. `defineKnipConfig` from `@underpin/config/knip` builds a Knip config: `internalPackages` reports unused entry exports in workspaces whose `exports` are not a public API, `exports: false` checks only dependencies and files, and every other Knip option passes through. `@underpin/config/tsconfig/base.json`, `react.json` and `library.json` are strict, `noEmit` bases with `Bundler` resolution, so a repository's own tsconfig package can become an `extends`. Knip 6 is a new optional peer dependency. The oxlint, oxfmt and other exports are unchanged.
