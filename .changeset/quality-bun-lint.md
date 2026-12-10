---
"@underpin/config": major
---

`quality.yml` can run commands on a pinned Bun canary, and its default commands now lint with the canary's `bun lint` and test with `bun test --parallel`.

A command that starts with `bun-canary` runs on the canary set by the new `bun-canary-version` input (default `1.4.5-canary.20261209.1`). The workflow installs it from npm, checks the tarball against npm's hash, and installs it only when a command names `bun-canary`. The install and every other command stay on your stable Bun.

This is a major release because the defaults changed. A caller that keeps the default `commands` now runs `bun-canary lint --no-script --max-warnings=0 .` instead of `bunx oxlint --deny-warnings .`, and `bun test --parallel` instead of `bun run test`. `bun lint` reads the same `oxlint.config.ts` but also runs some React Compiler rules, so it can report warnings oxlint did not. To keep the old checks, pass them in `commands`. A caller that passes its own `commands` sees no change.

With a type-aware config, the pinned canary's `bun lint` is slow at exactly 4 threads, so on a 4-vCPU runner pass `--threads=2`.
