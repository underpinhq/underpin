---
"@underpin/checks": minor
---

Read the config from the `checks` key of `underpin.config.ts`, so one file can hold the settings of every Underpin tool. Other top-level keys are ignored. Type the file with `defineConfig` or `satisfies UnderpinConfig`. `underpin-checks.config.ts` still loads, with a deprecation warning, and a directory with both files is a config error. To move, rename the file and wrap its export in `{ checks: … }`.
