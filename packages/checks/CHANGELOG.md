# @underpin/checks

## 0.2.3

### Patch Changes

- Editors now show which matches `allow` exempts, how `exclude` combines with global exclusions and which paths `imports.entries` accepts. ([29fe58e](https://github.com/underpinhq/underpin/commit/29fe58e6819260d33167eba3182357a3123248e3))
- Updated dependencies
  - @underpin/utils@3.8.3

## 0.2.2

### Patch Changes

- The `names` check runs about a third faster. Projects that read the same file now share one parsed copy of it, when their compiler options parse it the same way, and the parser skips JSDoc that cannot change a type, as `tsc` does. On Highseat it took 8.5–10.0 s instead of 12.2–14.1 s locally, and on Slype 3.8 s instead of 5.8 s, with the same verdict for every function. ([f3f531e](https://github.com/underpinhq/underpin/commit/f3f531ef9f91f2ce568e0ae94a5945d27fb2e56a))

## 0.2.1

### Patch Changes

- Counts in the summary lines now come from `formatCount` in `@underpin/utils`, so large counts get thousands separators ("1,204 files checked"). `@underpin/utils` is now a dependency. ([cb87faf](https://github.com/underpinhq/underpin/commit/cb87fafdf32531b79f7f01bf53dbe7642956993e))
- Updated dependencies
  - @underpin/utils@3.8.0

## 0.2.0

### Minor Changes

- Read the config from the `checks` key of `underpin.config.ts`, so one file can hold the settings of every Underpin tool. Other top-level keys are ignored. Type the file with `defineConfig` or `satisfies UnderpinConfig`. The search walks up past an `underpin.config.ts` without a `checks` key, so a package can keep one for other tools, and `checks: null` is a config error. The 0.1 shape still loads with a deprecation warning, from `underpin-checks.config.ts` or any file given with `--config`, and `defineConfig` still accepts it. A directory with both files is a config error. To move, rename the file and wrap its export in `{ checks: … }`. ([28548e7](https://github.com/underpinhq/underpin/commit/28548e797e3763e13345eaf0046f739550049f65))
- Apply `allow` to each match instead of the whole line. A line with an allowed match and a forbidden one, such as `Intl.DisplayNames` next to `Intl.NumberFormat`, now fails. An `allow` pattern must overlap the match it passes: `href=` before a URL no longer passes the URL, so widen it to `href="https?://[^"]*"`. The `hosts` match now runs to the end of the URL, so a pattern for an allowed host overlaps it. A line longer than 4096 characters keeps its finding without `allow`, since JavaScript matches the patterns. ([28548e7](https://github.com/underpinhq/underpin/commit/28548e797e3763e13345eaf0046f739550049f65))

### Patch Changes

- Pin the TypeScript compiler that `names` loads to 5.9.3, so every install of the CLI runs the same compiler. ([28548e7](https://github.com/underpinhq/underpin/commit/28548e797e3763e13345eaf0046f739550049f65))

## 0.1.0

### Minor Changes

- Add `@underpin/checks`, a CLI that runs repository checks from one config file, `underpin-checks.config.ts`. `underpin-checks <check>` runs one check, and `underpin-checks all` runs every check the config names. Each finding prints as `path:line` with the offending line, and the CLI exits with 1 on findings and 2 on any other failure, such as a config error. ([249cefc](https://github.com/underpinhq/underpin/commit/249cefcf95240b5d102a817fadaa7a281b9faf24))

  The checks are `comments` (issue IDs with the configured prefixes, pull request numbers and agent markers in comments), `intl` (Intl formatters and `toLocale*String` calls), `colors` (hex, `oklch`, `rgb` and `hsl` literals), `hosts` (absolute URLs), `radius` (arbitrary Tailwind radii), `names` (a `get*` function that may return nothing, or a `find*` function that always returns) and `imports` (runtime imports reachable from the entry modules that do not resolve). The pattern checks run `git grep` on tracked files, and a `custom` map adds more patterns. The CLI runs on Bun.
