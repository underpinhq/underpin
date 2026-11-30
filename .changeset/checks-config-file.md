---
"@underpin/checks": minor
---

Read the config from the `checks` key of `underpin.config.ts`, so one file can hold the settings of every Underpin tool. Other top-level keys are ignored. Type the file with `defineConfig` or `satisfies UnderpinConfig`. The search walks up past an `underpin.config.ts` without a `checks` key, so a package can keep one for other tools, and `checks: null` is a config error. The 0.1 shape still loads with a deprecation warning, from `underpin-checks.config.ts` or any file given with `--config`, and `defineConfig` still accepts it. A directory with both files is a config error. To move, rename the file and wrap its export in `{ checks: … }`.
