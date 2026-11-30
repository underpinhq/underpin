# @underpin/checks

Repository checks for Bun monorepos, run from one CLI: `underpin-checks`. Each check fails CI with a `path:line` for every finding.

| Check | Fails on |
| --- | --- |
| `comments` | An issue ID (`HS-340`), a pull request number (`(#45)`), `issue #12` or an agent marker (`ponytail:`) in a comment |
| `intl` | An `Intl` constructor or a `toLocaleString`, `toLocaleDateString` or `toLocaleTimeString` call outside the formatting modules |
| `colors` | A hex, `oklch`, `rgb(a)` or `hsl(a)` colour literal outside the design tokens |
| `hosts` | An absolute URL in code that must load nothing from a third-party host |
| `radius` | An arbitrary Tailwind radius (`rounded-[3px]`, `rounded-t-(--x)`) or a `border-radius` declaration |
| `names` | A `get*` function that may return `undefined` or `null`, or a `find*` function that always returns a value |
| `imports` | A runtime import, reachable from the entry modules, that does not resolve |

The pattern checks (`comments`, `intl`, `colors`, `hosts`, `radius` and custom checks) run `git grep`, so they read only tracked files: `git add` a new file before you run them. `names` reads each project's types with the TypeScript 5 compiler API. `imports` resolves every import with Bun's resolver without running any module, so a package a workspace imports but does not declare fails the check instead of crashing the app at boot under an isolated install.

The CLI runs on Bun 1.2 or later.

## Setup

```bash
bun add -d @underpin/checks
```

Create `underpin-checks.config.ts` at the repository root. A check runs only when the config names it. Paths are git pathspecs, relative to the config file:

```ts
import { defineConfig } from "@underpin/checks"

export default defineConfig({
  // Skipped by every pattern check.
  exclude: ["**/*.gen.ts"],
  comments: { prefixes: ["HS", "ANA"] },
  intl: {
    paths: ["apps/web/src", "apps/api/src"],
    exclude: ["apps/web/src/lib/format.ts", "**/*.test.ts"],
  },
  colors: { paths: ["apps/web/src"], exclude: ["apps/web/src/styles.css"] },
  hosts: {
    paths: ["apps/web/src", "apps/web/index.html"],
    // A line matching one of these passes.
    allow: ["placeholder=", "href="],
  },
  names: {
    // A name customer code calls keeps its name whatever it returns.
    allow: ["packages/sdk/src/index.ts:getAttributionId"],
  },
  imports: { entries: ["apps/api/src/index.ts", "packages/db/prisma.config.ts"] },
  custom: {
    sql: {
      pattern: "[)'a-z0-9_] AS [a-z_]",
      paths: ["packages/clickhouse/src"],
      message: "a ClickHouse alias is a lowercase `as`",
    },
  },
})
```

Then run one check, several, or every configured one:

```bash
bunx underpin-checks comments
bunx underpin-checks intl colors
bunx underpin-checks all
```

```text
apps/web/src/lib/sites.ts:4  format numbers and dates through the shared formatting module
    const NAMES = new Intl.DisplayNames("en", { type: "currency" })
intl: 1 finding
```

The CLI exits with 0 when every check passes and 1 on findings. Every other failure exits with 2 and a message: an unknown check name, `all` with no configured checks, a config error (an unknown option or a wrong type, which is usually a typo), an invalid pattern or a missing `git`. `underpin-checks --list` prints the checks the config turns on.

## Options

Every pattern check takes `paths`, `exclude`, `allow`, `message` and `binary`. `allow` holds extended regular expressions: a line that matches one passes. Binary files are skipped, as with `git grep -I`. Set `binary: true` to search them too: a match in one prints as the file path with no line.

| Check | Option | Default |
| --- | --- | --- |
| `comments` | `prefixes`: issue-ID prefixes | none, so only pull request numbers, `issue #N` and markers fail |
| `comments` | `markers`: literal agent markers | `["ponytail:"]` |
| `comments` | `paths` | `*.ts`, `*.tsx`, `*.prisma`, `*.sql`, `*.css`, `*.sh`, `*.yml`, `*Dockerfile`, `.env.example` |
| `intl`, `colors`, `hosts`, `radius` | `paths` | `*.ts`, `*.tsx` |
| `names` | `projects`: globs of `tsconfig.json` files | `apps/*/tsconfig.json`, `packages/*/tsconfig.json`, `scripts/tsconfig.json` |
| `names` | `exclude`: globs of files to skip | test files (`**/*.test.ts`, `**/*.test.tsx`) are always skipped |
| `names` | `allow`: `"path:functionName"` entries | none |
| `imports` | `entries`: entry modules | required, at least one. Running `imports` without them is a config error, so the guard cannot turn off silently |

A custom check under `custom` takes a `pattern` (an extended regular expression, as in `git grep -E`), `paths`, a `message` and optionally `ignoreCase`. It runs by its key, and `all` includes it.

## Migrating from the package.json scripts

Each repository's `git grep` one-liners and check scripts map to one config key. The paths and exclusions move into the config unchanged.

| Script today | Config key | Difference |
| --- | --- | --- |
| `lint:comments` (`git grep` for `(HS\|ANA)-[0-9]+`, `(#N)`, `ponytail:`) | `comments` with `prefixes` | The default paths and comment starts are the broader set: `#` and `--` comments in SQL, shell, YAML and Dockerfiles too |
| `lint:intl` | `intl` | Every `Intl.*` constructor fails, `Intl.DisplayNames` and `Intl.PluralRules` included. Allow one with `allow: ["Intl\\.DisplayNames"]` |
| `lint:colors` | `colors` | `rgb()`, `rgba()`, `hsl()` and `hsla()` fail as well as hex and `oklch()` |
| `lint:hosts` (with `--and --not -e …`) | `hosts` with `allow` | None |
| A script without `-I` (all of Slype's) | `binary: true` on that check | None. Without it, binary files are skipped |
| `lint:radius` | `radius` | None |
| `lint:sql` and other one-off patterns | `custom` | None |
| `lint:names` (`packages/lint-names`) | `names` | The contract-name list moves to `allow`. `*.e2e.ts` files are checked unless `exclude` skips them |
| `apps/api/scripts/check-imports.ts` | `imports` with `entries` | Findings carry the line of the import |

Then replace each script with the CLI and delete the old package:

```json
{
  "scripts": {
    "lint:checks": "underpin-checks all"
  }
}
```

## License

MIT
