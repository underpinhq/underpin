# @underpin/checks

The `underpin-checks` CLI and its config. Repo-wide rules (checks, changesets, releasing) are in the root `AGENTS.md`.

- **The CLI runs on Bun.** `imports` uses `Bun.Transpiler` and `Bun.resolveSync`, the tests use `Bun.spawnSync`, and the config file is TypeScript that Bun imports directly. `bin/underpin-checks.js` is committed with a `bun` shebang and imports `dist/cli.js`, so it needs a build to run.
- **Pattern checks match the `git grep` one-liners they replace.** A pattern change changes findings in every repository that uses the check, so it is a minor bump at least, and a major one when it fails code that passed.
- **`names` loads TypeScript 5 under the alias `underpin-checks-typescript`.** TypeScript 7 has no JavaScript API. `checks.ts` imports `names.ts` and `imports.ts` lazily, so the other checks never load the compiler.
- **Tests build temporary git repositories** with `src/testing.ts`, because `git grep` reads only tracked files.
