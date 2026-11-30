---
"@underpin/checks": minor
---

Add `@underpin/checks`, a CLI that runs repository checks from one config file, `underpin-checks.config.ts`. `underpin-checks <check>` runs one check, and `underpin-checks all` runs every check the config names. Each finding prints as `path:line` with the offending line, and the CLI exits with 1 on findings and 2 on any other failure, such as a config error.

The checks are `comments` (issue IDs with the configured prefixes, pull request numbers and agent markers in comments), `intl` (Intl formatters and `toLocale*String` calls), `colors` (hex, `oklch`, `rgb` and `hsl` literals), `hosts` (absolute URLs), `radius` (arbitrary Tailwind radii), `names` (a `get*` function that may return nothing, or a `find*` function that always returns) and `imports` (runtime imports reachable from the entry modules that do not resolve). The pattern checks run `git grep` on tracked files, and a `custom` map adds more patterns. The CLI runs on Bun.
