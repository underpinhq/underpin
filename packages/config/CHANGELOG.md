# @underpin/config

## 2.1.2

### Patch Changes

- Update the bundled agent skills. `formatting` now follows the repo's import rule before preferring `~/*` aliases, names `get*` and `find*` as the `names` check in `@underpin/checks` does, leaves one-line guards unbraced, allows an empty `catch` only for a degraded mode the product defines, and covers comment cleanup, JSDoc and interface copy. `testing` decides which tests are worth writing instead of asking for full coverage. `commits` amends only commits that no open pull request contains. `dependencies` checks exact pins with taze's `-l` flag. ([3ad5e42](https://github.com/underpinhq/underpin/commit/3ad5e42b1ff4ca218749316f904fc5491d04c26f))

## 2.1.1

### Patch Changes

- `underpin prepare-package` turns an export written as one path, such as `"./button": "./src/button.tsx"`, into `{ types, default }` instead of `{ types, import }`, so `require` reaches it too. ([290fa65](https://github.com/underpinhq/underpin/commit/290fa658920c4ab7979cd7520390f855c938bb7f))

## 2.1.0

### Minor Changes

- Adds the `openapi-diff.yml` workflow. It shows a pull request's changes to a public OpenAPI spec, so a repository no longer has to commit the generated spec. It generates the spec on the pull request and on its base with your `generate` command, compares them with oasdiff, and keeps one pull request comment with the changes. A breaking change fails the check until the pull request has the `api-breaking` label. The calling job needs `contents: read` and `pull-requests: write`. ([5a24212](https://github.com/underpinhq/underpin/commit/5a242123df12b40f6a9ffe020ebd7c05c2a0a4de))

## 2.0.1

### Patch Changes

- Clarify which settings override the Knip preset and shorten the setup notes for Oxlint. The presets and release commands work as before. ([e325543](https://github.com/underpinhq/underpin/commit/e32554357504d5e753c0c72fc90cc39a3b511c2f))

## 2.0.0

### Major Changes

- `quality.yml` can run commands on a pinned Bun canary, and its default commands now lint with the canary's `bun lint` and test with `bun test --parallel`. ([350941c](https://github.com/underpinhq/underpin/commit/350941cedab5a489cadf273ca2b7e66146ac5091))

  A command that starts with `bun-canary` runs on the canary set by the new `bun-canary-version` input (default `1.4.5-canary.20261209.1`). The workflow installs it from npm, checks the tarball against npm's hash, and installs it only when a command names `bun-canary`. The install and every other command stay on your stable Bun.

  This is a major release because the defaults changed. A caller that keeps the default `commands` now runs `bun-canary lint --no-script --max-warnings=0 .` instead of `bunx oxlint --deny-warnings .`, and `bun test --parallel` instead of `bun run test`. `bun lint` reads the same `oxlint.config.ts` but also runs some React Compiler rules, so it can report warnings oxlint did not. To keep the old checks, pass them in `commands`. A caller that passes its own `commands` sees no change.

  With a type-aware config, the pinned canary's `bun lint` is slow at exactly 4 threads, so on a 4-vCPU runner pass `--threads=2`.

### Minor Changes

- `docker-image.yml` no longer writes the layer cache from a pull request. A pull request still reads the default branch's layers and its own, but skips the export, which took 85–93 s of a 126–135 s build in Highseat and Revinel. A push to the default branch writes the cache as before. Set the new `pull-request-cache` input to `write` to keep writing `<cache-scope>-pr` from pull requests. ([14ef9b9](https://github.com/underpinhq/underpin/commit/14ef9b932e8c8a0027755d94010c3735209a05c6))
- `quality.yml` takes a `fetch-depth` input, passed to the checkout. Set it to `0` to fetch the whole history, so a command such as `bun test --changed=origin/main` can compare the pull request with its base branch. The default stays `1`. ([9757d87](https://github.com/underpinhq/underpin/commit/9757d87ec50c2071d6f41e41aaf2eba99436bc2a))

## 1.17.0

### Minor Changes

- The `docker-image.yml` workflow takes a `cache-url` input, the cache service for its layer cache. Avrea runners need `https://cache.avrea.com/`. Without it, their builds fall back to GitHub's slower cache. ([6f34c08](https://github.com/underpinhq/underpin/commit/6f34c08cf972d1dd4fb03832d1da490c89317d7b))

## 1.16.1

### Patch Changes

- `underpin publish` skips a version when `npm publish` reports it is on npm already. A run that starts right after another run's publish can still plan that version, because `npm view` lags behind the registry for a short while. That run used to fail with `409 Cannot publish over previously staged version`. ([15e5dc1](https://github.com/underpinhq/underpin/commit/15e5dc1ba44f63d674b499283b063f525803ae0e))

  The `lefthook-oxlint.json` pre-commit command no longer fails when every staged file sits under oxlint's `ignorePatterns`. It passes `--no-error-on-unmatched-pattern`.

## 1.16.0

### Minor Changes

- `defineKnipConfig` adds `underpin.config.ts` to the root workspace's entry files when the project root holds it. Knip no longer reports the file, or the packages it imports, as unused, so you can delete the `".": { entry: ["underpin.config.ts"] }` line from your Knip config. A new `cwd` option sets the project root when Knip runs from another directory. ([e086ba0](https://github.com/underpinhq/underpin/commit/e086ba0a3acdac8b620f70231548b1527fd884de))

## 1.15.0

### Minor Changes

- Update `actions/checkout` in the reusable workflows (`quality.yml`, `docker-image.yml`, `public-sync.yml`, `public-version.yml` and `public-release.yml`) to v7.0.1, pinned by commit SHA. A calling repository picks this up when it moves its workflow pin to the release commit. ([28548e7](https://github.com/underpinhq/underpin/commit/28548e797e3763e13345eaf0046f739550049f65))

## 1.14.0

### Minor Changes

- Add two reusable GitHub workflows for pull request checks. `quality.yml` installs Bun and the dependencies, then runs your list of check commands and reports each one. `docker-image.yml` builds a Dockerfile without pushing it, with a GitHub Actions cache that pull requests cannot write into for the default branch. See "CI workflows" in the README. ([c790f75](https://github.com/underpinhq/underpin/commit/c790f75e56617ff45c77dd06b72a2d58a13d7b5c))

## 1.13.0

### Minor Changes

- Add a Knip preset and TypeScript bases for Bun workspace monorepos. `defineKnipConfig` from `@underpin/config/knip` builds a Knip config: `internalPackages` reports unused entry exports in workspaces whose `exports` are not a public API, `exports: false` checks only dependencies and files, and every other Knip option passes through. `@underpin/config/tsconfig/base.json`, `react.json` and `library.json` are strict, `noEmit` bases with `Bundler` resolution, so a repository's own tsconfig package can become an `extends`. Knip 6 is a new optional peer dependency. The oxlint, oxfmt and other exports are unchanged. ([f7e9552](https://github.com/underpinhq/underpin/commit/f7e955296316c123fdd992d630fe4f525a8a1717))

## 1.12.4

### Patch Changes

- The `commits` and `formatting` skills match the versions agents use day to day. `commits` asks for a subject line only and explains when to fold a follow-up into the previous commit. `formatting` brings the current rules on function declarations, exports, braces and reusing shared helpers. ([b8fd520](https://github.com/underpinhq/underpin/commit/b8fd5206724db9007d9757a07c1915b731ea9c3d))

## 1.12.3

### Patch Changes

- The `dependencies` skill covers two more cases. "Duplicate transitive copies" explains how to clear a stale hoisted copy with a clean reinstall. "Exact pins" says to find out why a version is pinned before keeping the pin. ([9fee332](https://github.com/underpinhq/underpin/commit/9fee3324aff196ee5da93dd6b3d63a57f15da072))

## 1.12.2

### Patch Changes

- `underpin publish` resolves `workspace:` ranges for a package that publishes from its own directory. It writes the siblings' versions into `package.json` for the publish, and restores the file afterwards. Before this fix, such a package reached npm with `workspace:^` in its dependencies, and every install outside the monorepo failed. ([ba47043](https://github.com/underpinhq/underpin/commit/ba47043283d5c6f75b6002b632a3e22d8c2a4d36))

## 1.12.1

### Patch Changes

- The `underpin` and `kodeks` bins point at a committed `bin/underpin.js`, which loads the built CLI. A package manager now links them at install time even in a workspace that builds the package from source, where `dist` does not exist yet. ([0e07861](https://github.com/underpinhq/underpin/commit/0e0786114699fc0f6e4c215a3315d2c453e8c27d))

## 1.12.0

### Minor Changes

- The package is renamed from `@dirstack/kodeks` to `@underpin/config`, and its CLI from `kodeks` to `underpin`. `@dirstack/kodeks` stays on npm at 1.11.0. ([775d4d8](https://github.com/dirstack/kodeks/commit/775d4d86bc0b75e8368b88274a997681f3a0b47c))

  To move over, replace the package name in your `package.json` and in every path that names it, such as `node_modules/@dirstack/kodeks/configs/...` in `lefthook.json` and `commitlint.json`, `@dirstack/kodeks/oxlint` in `oxlint.config.ts` and `@dirstack/kodeks/changesets-changelog` in `.changeset/config.json`. The rest keeps working:

  - The CLI is also installed as `kodeks`, so scripts and workflows that call `kodeks` run the new package.
  - The config file is now `underpin.release.json`. A repository that only has `kodeks.release.json` is read as before, and `underpin sync-public` writes the mirror's config under the name the mirror already uses.
  - `underpin changesets init` writes `@underpin/config/changesets-changelog`.
  - The `public-sync.yml` workflow runs `@underpin/config` when the monorepo lists it, and `@dirstack/kodeks` when it lists only that name.
  - The `public-release.yml` workflow's default `publish-command` is now `bun run underpin publish`, which only runs a locally installed CLI and never fetches a package from npm. A caller that bumps its pin to this release while it still depends on `@dirstack/kodeks` must pass `publish-command: bunx kodeks publish`, or rename its dependency in the same change.
- `kodeks sync-public` now replaces only the package directories it lists. Other packages in the mirror stay, where it used to delete the mirror's whole `packages` directory. A package removed from the list now stays in the mirror until you delete it there. ([651f3be](https://github.com/dirstack/kodeks/commit/651f3be997ccf467d492504fbe9a6a33bcf05fda))

  The new `sync.packagesOnly` option (`--packages-only`) writes only those package directories and leaves every root file in the mirror alone, the generated `.gitignore` and `kodeks.release.json` included. Use it for a public monorepo that owns its root files and develops packages of its own next to the mirrored ones.

## 1.11.0

### Minor Changes

- Add a `publish-command` input to the `public-release.yml` workflow. It sets the command that publishes and defaults to `bunx kodeks publish`. ([9528574](https://github.com/dirstack/kodeks/commit/952857417c91d0a8e8e07d71e58f95e2f86513ab))

### Patch Changes

- Document that the `version-command` input of the `public-version.yml` workflow runs without a shell. Put several commands in a `package.json` script. ([0eb8722](https://github.com/dirstack/kodeks/commit/0eb8722c159a7e731d26bea5978dc1973dc5f9e3))
