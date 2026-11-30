# @underpin/checks

The `underpin-checks` CLI and its config. Repo-wide rules (checks, changesets, releasing) are in the root `AGENTS.md`.

- **The CLI runs on Bun.** `imports` uses `Bun.Transpiler` and `Bun.resolveSync`, the tests use `Bun.spawnSync`, and the config file is TypeScript that Bun imports directly. `bin/underpin-checks.js` is committed with a `bun` shebang and imports `dist/cli.js`, so it needs a build to run.
- **Pattern checks match the `git grep` one-liners they replace.** A pattern change changes findings in every repository that uses the check, so it is a minor bump at least, and a major one when it fails code that passed.
- **`names` loads TypeScript 5 under the alias `underpin-checks-typescript`, pinned to an exact version.** TypeScript 7 has no JavaScript API. Consumers run the CLI through `bunx` in images without a lockfile entry for it, so a range would resolve a new compiler on every build. `checks.ts` imports `names.ts` and `imports.ts` lazily, so the other checks never load the compiler.
- **`allow` filters each match, not the line.** `git grep` finds the lines, then `grep.ts` finds each match again in JavaScript and drops a line only when an `allow` match overlaps every match on it. `toJavaScriptPattern` translates the POSIX classes, so a preset pattern may use only syntax both engines read the same way. A check whose `git grep` pattern spans more than one finding, as `comments` does with its comment start, passes a separate `matches` pattern.
- **The config is the `checks` key of `underpin.config.ts`.** Other keys belong to other Underpin tools and are never validated here. `underpin-checks.config.ts`, the 0.1 file, still loads with a deprecation warning.
- **Tests build temporary git repositories** with `src/testing.ts`, because `git grep` reads only tracked files.
- **Exit code 1 means findings, and only findings.** Every other failure (a config error, an unknown check, a failed `git grep`) throws a `ChecksError` or exits with 2, so CI never reads a broken setup as failing code. A check that would check nothing, such as `imports` without entry modules, is a config error.
- **`src/validate.ts` holds the schema of every option.** A new option goes into its check's schema there, or every config that sets it fails with "Unknown option".
