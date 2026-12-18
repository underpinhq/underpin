# @underpin/config

[![npm version](https://img.shields.io/npm/v/%40underpin%2Fconfig.svg)](https://www.npmjs.com/package/@underpin/config)
[![license](https://img.shields.io/npm/l/%40underpin%2Fconfig.svg)](https://github.com/underpinhq/underpin/blob/main/packages/config/LICENSE)

Shared linter configurations and release tooling for TypeScript projects.

`@underpin/config` provides reusable, opinionated configurations for maintaining consistent code quality across TypeScript projects, plus an `underpin` CLI that releases npm packages with Changesets: from a single-package repository, a public monorepo, or a private monorepo through a public mirror.

## Usage

### oxlint

```bash
bun add -d @underpin/config oxlint
```

Create a `.oxlintrc.json` file in your project root:

```json
{
  "extends": ["./node_modules/@underpin/config/configs/oxlint-base.json"]
}
```

For Next.js projects, use the Next.js preset:

```json
{
  "extends": ["./node_modules/@underpin/config/configs/oxlint-next.json"]
}
```

For TanStack projects, use the TanStack preset:

```json
{
  "extends": ["./node_modules/@underpin/config/configs/oxlint-tanstack.json"]
}
```

### oxfmt

```bash
bun add -d @underpin/config oxfmt
```

Since oxfmt does not support configuration inheritance, you have two options:

**Option 1: Reference via CLI flag**

Add to your `package.json` scripts:

```json
{
  "scripts": {
    "format": "oxfmt --config ./node_modules/@underpin/config/configs/oxfmt.json --write ."
  }
}
```

**Option 2: Copy configuration locally**

```bash
cp ./node_modules/@underpin/config/configs/oxfmt.json ./.oxfmtrc.json
```

### TypeScript

```bash
bun add -d @underpin/config typescript
```

Three bases, for Bun workspace monorepos that type-check with `tsc --noEmit` and build with a bundler:

| Base | Adds |
| --- | --- |
| `@underpin/config/tsconfig/base.json` | Strict, `ESNext` with the DOM libraries, `Bundler` resolution, `noUncheckedIndexedAccess`, `noEmit` |
| `@underpin/config/tsconfig/react.json` | The base with `"jsx": "react-jsx"` |
| `@underpin/config/tsconfig/library.json` | The base with `declaration` and `isolatedDeclarations`, for a published package whose bundler emits the declarations |

Extend one in each workspace and set what differs, such as `types`:

```json
{
  "extends": "@underpin/config/tsconfig/react.json",
  "compilerOptions": {
    "types": ["bun", "vite/client"],
    "paths": { "~/*": ["./src/*"] }
  }
}
```

A repository with an internal tsconfig package, such as `packages/tsconfig`, can keep it: add `@underpin/config` to that package's devDependencies and make its `base.json` extend this one. Under Bun's isolated install, a workspace resolves `extends` only through the packages it declares.

### Knip

```bash
bun add -d @underpin/config knip
```

`defineKnipConfig` builds a Knip config for a Bun workspace monorepo. Knip reads the workspaces from the root `package.json`, and every Knip option passes through. Create `knip.ts` in the project root:

```ts
import { defineKnipConfig } from "@underpin/config/knip"

export default defineKnipConfig({
  // Workspaces whose `exports` are not a public API: an export nothing imports is dead.
  internalPackages: ["packages/core"],
  workspaces: {
    // Imported by the generated Prisma client, which is gitignored.
    "packages/database": { ignoreDependencies: ["@prisma/client"] },
  },
})
```

When the project root holds `underpin.config.ts`, the preset adds it to the root workspace's `entry`. The Underpin tools load that file by name, so without the entry Knip reports it, and the packages it imports, as unused. That entry replaces Knip's default `index` and `src/index` entries at the root, so list any other root entry file in `workspaces["."].entry`. Pass `cwd` when Knip runs from another directory than the project root.

Set `exports: false` to check only dependencies and files. It turns off the `exports`, `types`, `nsExports`, `nsTypes`, `enumMembers` and `duplicates` rules, and a rule you set in `rules` still wins.

### Commitlint

```bash
bun add -d @underpin/config @commitlint/cli @commitlint/config-conventional
```

Create a `commitlint.json` file in your project root:

```json
{
  "extends": ["./node_modules/@underpin/config/configs/commitlint.json"]
}
```

### Semantic Release

```bash
bun add -d @underpin/config semantic-release conventional-changelog-conventionalcommits
```

Create a `release.json` file in your project root:

```json
{
  "extends": "@underpin/config/semantic-release"
}
```

A dry-run variant is also available for CI validation:

```json
{
  "extends": "@underpin/config/semantic-release-dry-run"
}
```

### Lefthook

```bash
bun add -d @underpin/config lefthook
```

Create a `lefthook.json` file in your project root and extend the hooks you need:

```json
{
  "extends": [
    "node_modules/@underpin/config/configs/lefthook-oxlint.json",
    "node_modules/@underpin/config/configs/lefthook-oxfmt.json",
    "node_modules/@underpin/config/configs/lefthook-commitlint.json"
  ]
}
```

**Available hooks:**
- `lefthook-oxlint.json` — Lints and fixes staged files with oxlint (pre-commit)
- `lefthook-oxfmt.json` — Formats staged files with oxfmt (pre-commit)
- `lefthook-commitlint.json` — Validates commit messages (commit-msg)
- `lefthook-typescript.json` — Type checks with tsc (pre-commit)

## Releasing packages

`@underpin/config` releases packages with [Changesets](https://github.com/changesets/changesets). A changeset is a small Markdown file in `.changeset/` that names the packages to bump, the bump type and a changelog line. Pushing to `main` never publishes on its own. You decide when to release by merging the "Version Packages" pull request.

1. **Version.** A pushed changeset opens or updates the "Version Packages" pull request. Merging it bumps the versions and writes each package's `CHANGELOG.md` on `main`.
2. **Release.** The release workflow builds the packages and runs `underpin publish`. It publishes each version that is not on npm yet and creates its GitHub Release, with the version's changelog section as the release notes.

`underpin publish` skips versions that are already on npm, so a push that changes no version publishes nothing. The dist-tag follows the version: `1.2.3` publishes under `latest`, `1.2.3-beta.0` under `beta` and is marked as a GitHub prerelease. A stable version below the current `latest`, such as a `1.0.1` backport after `2.0.0`, publishes under `latest-1`, so `latest` never moves backwards. `underpin publish` passes `--provenance`, so a publish that cannot attest provenance fails instead of succeeding without it.

The `releaseTag` setting picks the release tags. With `"version"`, one release tagged `v<version>` lists every package, and `underpin publish` stops before publishing when the packages have different versions. With `"package"`, each package gets its own release tagged `<name>@<version>`. The default is `"version"` for one package and `"package"` for several.

A re-run recovers a release that failed after its packages reached npm. For a version that is already on npm, `underpin publish` reads the commit npm recorded at publish time (`gitHead`). It creates the missing release at that commit only when the commit belongs to the repository. A version published by hand, or by an earlier setup, gets no release.

### Single package or public monorepo

```bash
bun add -d @underpin/config @changesets/cli
bun run underpin changesets init --repo acme/acme-js
```

`--repo` links each changelog entry to the commit that added its changeset. Leave it out for a private repository.

A single-package repository needs no `underpin.release.json`: when the root `package.json` is not private, `underpin publish` publishes the root package. A public monorepo lists its packages:

```json
{
  "packages": ["core", "sdk"]
}
```

Each package publishes from `dist` when the build wrote `dist/package.json` (see `underpin prepare-package` below), and from its own directory otherwise, where npm reads the `files` field. Set `publishDir` to pick the directory explicitly.

Call the version and release workflows on every push to `main`. Both are cheap when there is nothing to do: the version job only touches the pull request when changesets are pending, and the release job publishes nothing when every version is already on npm.

```yaml
# .github/workflows/release.yml
name: Release

on:
  push:
    branches: [main]
  workflow_dispatch:

concurrency:
  group: release
  cancel-in-progress: false

jobs:
  version:
    # A manual run can target any branch, so only main may version or publish.
    if: github.ref == 'refs/heads/main'
    permissions:
      contents: write
      pull-requests: write
    uses: underpinhq/underpin/.github/workflows/public-version.yml@<release commit SHA> # @underpin/config@<version>

  release:
    if: github.ref == 'refs/heads/main'
    permissions:
      contents: write
      id-token: write
    uses: underpinhq/underpin/.github/workflows/public-release.yml@<release commit SHA> # @underpin/config@<version>
```

Both workflows accept `bun-version` or `bun-version-file` (such as `.bun-version`), and `install-command`. The release workflow also accepts `build-command` and `publish-command` (default `bun run underpin publish`, which runs only the locally installed CLI). Set up [trusted publishing](#trusted-publishing-on-npmjscom) with `release.yml` as the workflow filename.

To move an existing package over, set `version` in `package.json` to the version that is on npm now, so the first changeset bumps from there.

This package releases itself this way, from the [`underpinhq/underpin`](https://github.com/underpinhq/underpin) monorepo. Its `release.yml` calls the workflows by path and runs the CLI built from the same commit.

### Private monorepo through a public mirror

npm only attests [provenance](https://docs.npmjs.com/generating-provenance-statements) for packages published from a public repository. A private monorepo that ships public client packages therefore publishes them from a public mirror repository. `@underpin/config` provides the commands and reusable GitHub workflows for that setup.

The mirror setup adds a sync step between versioning and releasing:

1. **Version (monorepo).** Merging the "Version Packages" pull request bumps the versions on `main`.
2. **Sync (monorepo to mirror).** The version bump on `main` runs `underpin sync-public`, which copies the listed packages and root files into a checkout of the mirror and pushes the result.
3. **Release (mirror).** The sync commit runs the mirror's release workflow, which runs `underpin publish`.

#### Setup in the monorepo

```bash
bun add -d @underpin/config @changesets/cli
```

Each public package publishes from its built `dist` directory. Run `underpin prepare-package` after the bundler, so `dist/package.json` points at the built files:

```json
{
  "scripts": {
    "build": "tsdown && underpin prepare-package"
  }
}
```

`underpin prepare-package [dir]` rewrites the entry points from `./src/*.ts` to `./*.js` and `./*.d.ts`, including nested conditions such as `react-server`. It points `main`, `module` and `types` at the root export's built files, and drops them when the package has no root export. It also replaces `workspace:` ranges with the sibling package versions, removes `files`, `scripts`, `devDependencies` and `publishConfig.directory`, and copies the package's own `README.md` and `LICENSE` into `dist`.

Create a `underpin.release.json` in the repository root. The commands read their defaults from this file, and command-line flags override them:

```json
{
  "packages": ["core", "sdk", "react"],
  "releaseTag": "version",
  "sync": {
    "packages": ["core", "sdk", "react", "tsconfig"],
    "licenseFrom": "packages/sdk/LICENSE",
    "extra": ["scripts/mirror/root:."]
  }
}
```

| Field | Default | Description |
| --- | --- | --- |
| `packagesDir` | `"packages"` | Directory that holds the package directories, in both repositories. |
| `packages` | The root package, when it is not private | Package directories to publish, in publish order. |
| `publishDir` | `"dist"` when it holds a `package.json`, else the package itself | Directory inside each package that npm publishes. The mirror's config always gets `"dist"`. |
| `releaseTag` | `"version"` for one package, `"package"` for several | `"version"` tags one `v<version>` release for packages released in lockstep. `"package"` tags one `<name>@<version>` release per package. |
| `sync.packages` | `packages` | Package directories to mirror. Add shared private packages the public ones build with, such as a `tsconfig` package. |
| `sync.licenseFrom` | | File copied to the mirror's root `LICENSE`. |
| `sync.extra` | | Files or directories copied into the mirror, as `"source"` (same path) or `"source:destination"`. A directory merges into the destination. Files git ignores inside a directory are skipped, and an extra file that git ignores is an error. |
| `sync.exclude` | | Names skipped at any depth, on top of `dist`, `node_modules` and `.turbo`. |
| `sync.packagesOnly` | `false` | Writes only the listed package directories and leaves every root file in the mirror alone: no `.gitignore`, `underpin.release.json`, `LICENSE` or extras. Use it for a public monorepo that owns its root files and holds packages of its own next to the mirrored ones. It cannot be combined with `sync.licenseFrom` or `sync.extra`. |

Keep the mirror's root files in the monorepo and list them in `sync.extra`. In the example above, `scripts/mirror/root/` holds the mirror's `README.md` and `package.json`. The mirror's `package.json` builds the public packages and needs `@underpin/config`:

```json
{
  "name": "acme-js",
  "private": true,
  "type": "module",
  "workspaces": ["packages/*"],
  "packageManager": "bun@1.3.14",
  "scripts": {
    "build": "bun run --filter '@acme/core' --filter '@acme/sdk' --filter '@acme/react' build"
  },
  "devDependencies": {
    "@underpin/config": "^1.9.0",
    "tsdown": "^0.22.3",
    "typescript": "^6.0.3"
  }
}
```

On every sync, `underpin sync-public` replaces each listed package directory in the mirror with the package files git does not ignore, so a local `.env` never reaches the mirror. Packages the mirror holds that are not listed stay, so a package removed from the list stays in the mirror until you delete it there. It only runs in a git repository, and stops with an error when `git ls-files` fails. Unless `sync.packagesOnly` is set, it also writes a `.gitignore` and a `underpin.release.json` that only holds the packages to publish, `publishDir` and the `releaseTag`. The mirror's `publishDir` is `"dist"`, so a build that skipped `underpin prepare-package` fails the publish instead of shipping the source manifest. Extras are copied last, so an extra can replace either generated file. Root files that were removed from the monorepo stay in the mirror until you delete them there.

The mirror keeps its own `bun.lock`, because the monorepo's lockfile describes private packages. The sync workflow refreshes it after each sync with `bun install --lockfile-only --ignore-scripts`, which resolves only what changed and installs nothing. The release then installs with `--frozen-lockfile`, so every publish builds with the versions committed in the mirror. After a local `underpin sync-public`, run that same command in the mirror before you commit.

#### Changesets

The Changesets config has no `extends`, so this package ships a template instead:

```bash
bun run underpin changesets init
```

This writes `.changeset/config.json` with two settings:

- `"privatePackages": { "version": false, "tag": false }` keeps every private workspace package out of versioning, so there is no `ignore` list to maintain.
- `"changelog": "@underpin/config/changesets-changelog"` writes changelog entries without commit hashes or pull request links, which would point at the private monorepo. With `--repo owner/name`, as in a public repository, each entry links to its commit instead. The changelog needs Node 22.12 or newer.

To release packages in lockstep, list them in `fixed` and set `"releaseTag": "version"` in `underpin.release.json`, so they share one `v<version>` GitHub Release. To publish prereleases, run `bunx changeset pre enter beta` and commit `.changeset/pre.json`. Run `bunx changeset pre exit` to return to stable versions. These settings apply to every setup.

#### Workflows

The monorepo calls the version and sync workflows. Pin them to the commit of a release:

```yaml
# .github/workflows/version.yml
name: Version

on:
  push:
    branches: [main]

concurrency:
  group: version
  cancel-in-progress: false

jobs:
  version:
    permissions:
      contents: write
      pull-requests: write
    uses: underpinhq/underpin/.github/workflows/public-version.yml@<release commit SHA> # @underpin/config@<version>
```

```yaml
# .github/workflows/sync-public.yml
name: Sync public mirror

on:
  push:
    branches: [main]
    paths:
      - "packages/core/**"
      - "packages/sdk/**"
      - "packages/react/**"
      - "packages/tsconfig/**"
      - "scripts/mirror/root/**"
      - "underpin.release.json"
  workflow_dispatch:

concurrency:
  group: sync-public
  cancel-in-progress: false

jobs:
  sync:
    permissions:
      contents: read
    uses: underpinhq/underpin/.github/workflows/public-sync.yml@<release commit SHA> # @underpin/config@<version>
    with:
      mirror-repository: acme/acme-js
    secrets:
      mirror-deploy-key: ${{ secrets.MIRROR_DEPLOY_KEY }}
```

The sync workflow runs the `@underpin/config` range from the monorepo's root `package.json`, without installing the monorepo's dependencies. Inputs: `mirror-repository` (required), `mirror-branch` (default `main`), `kodeks-version`, `commit-message`, and `lockfile-command` (empty skips the lockfile refresh). The version workflow accepts `bun-version`, `bun-version-file`, `install-command`, `version-command` (default `bunx changeset version`) and `title`.

GitHub starts no workflows for a pull request opened with the default `GITHUB_TOKEN`, so CI does not run on the "Version Packages" pull request. To run CI on it, pass a GitHub App token or a fine-grained token as the `github-token` secret of the version workflow.

The mirror calls the release workflow from its own `.github/workflows/release.yml`:

```yaml
# .github/workflows/release.yml in the mirror
name: Release

on:
  push:
    branches: [main]
  workflow_dispatch:

concurrency:
  group: release
  cancel-in-progress: false

jobs:
  release:
    permissions:
      contents: write
      id-token: write
    uses: underpinhq/underpin/.github/workflows/public-release.yml@<release commit SHA> # @underpin/config@<version>
```

The release workflow installs npm 11 (input `npm-version`), runs `install-command` (default `bun install --frozen-lockfile`) and `build-command` (default `bun run build`), then runs `publish-command` (default `bun run underpin publish`). Commit this file to the mirror once, by hand.

Pin each `uses:` to the commit SHA of a release, with the version in a comment, never to the tag: the sync receives the mirror's deploy key and the release holds `id-token: write`, so a moved tag could push to the mirror or publish to npm. Every action inside these workflows is pinned to a commit SHA as well, so the monorepo and the mirror can turn on *Require actions to be pinned to a full-length commit SHA* (Settings, Actions, General).

### Trusted publishing on npmjs.com

`underpin publish` authenticates with [npm trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC), so the publishing repository needs no `NPM_TOKEN`. npm attests provenance for each publish. Trusted publishing needs npm 11.5.1 or newer, and `underpin publish` stops with an error when the npm in `PATH` is older.

npm validates the **calling** workflow, so the reusable release workflow works as long as the trusted publisher names the publishing repository's own workflow file (the mirror's, in the mirror setup):

1. **Create each package.** npm cannot attach a trusted publisher to a package that does not exist. Publish the first version of each package by hand after `npm login`: build it, then run `npm publish --access public` in the directory `underpin publish` would publish from. Add `--tag beta` to make that first version a beta. Skip this step for a package that is already on npm.
2. **Add the trusted publisher.** On npmjs.com, open each package's *Settings*, find *Trusted Publisher*, and choose *GitHub Actions*. Enter the organization and repository that publish, and the workflow filename `release.yml` (the caller, not `public-release.yml`). Leave the environment empty. Allow the `npm publish` action.
3. **Lock it down.** Once a release has gone through, set each package's publishing access to *Require two-factor authentication and disallow tokens*.

#### Sync credential

The sync job pushes to the mirror with a deploy key. A push made with a deploy key starts the mirror's release workflow, which a push made with `GITHUB_TOKEN` would not.

1. Generate a key pair: `ssh-keygen -t ed25519 -N "" -C "mirror sync" -f mirror-deploy-key`.
2. In the mirror, open *Settings*, then *Deploy keys*, and add `mirror-deploy-key.pub` with **Allow write access**.
3. In the monorepo, open *Settings*, then *Secrets and variables*, then *Actions*, and add the contents of `mirror-deploy-key` as the secret `MIRROR_DEPLOY_KEY`.
4. Delete both key files from your machine.

### Command reference

```bash
underpin prepare-package [dir]
underpin publish [--packages a,b] [--publish-dir <dir>] [--dry-run]
underpin sync-public --target <dir> [--packages <list>] [--license-from <path>] [--extra <path>...] [--packages-only]
underpin changesets init [--repo <owner/name>] [--force]
```

Run `underpin <command> --help` for details. Run `underpin publish --dry-run` to print the publish and release decisions without publishing. `underpin publish` creates releases through the GitHub REST API with `GITHUB_TOKEN` (or `GH_TOKEN`). The repository comes from `GITHUB_REPOSITORY` or the `origin` remote.

## CI workflows

Three reusable workflows run a Bun repository's pull request checks, so each repository keeps only its own commands, Dockerfiles and spec generator.

- `quality.yml` checks out the repository, installs Bun (and Node.js when asked) and the dependencies, then runs each line of `commands` with `bash`. Every command runs even after one fails, the job fails when any did, and the run's summary page lists each command's result. A command is one line: a trailing `\` does not join it to the next. Put a longer command in a `package.json` script.

  A command that starts with `bun-canary` runs on a pinned Bun canary, installed next to the stable Bun that runs the install and every other command. The canary has `bun lint`, which runs your `oxlint.config.ts` faster than oxlint. Run it as `bun-canary lint --no-script --max-warnings=0 .`: `--no-script` skips a `lint` script in `package.json`, and `--max-warnings=0` fails on a warning, as `oxlint --deny-warnings` does. Compare its findings with oxlint's once before you switch: it also runs some React Compiler rules that oxlint does not. With a type-aware config, the pinned canary is slow at exactly 4 threads: on a 4-vCPU runner, pass `--threads=2`. `bun test --parallel` needs no canary.
- `docker-image.yml` builds a Dockerfile without pushing the image. Its layers go to the GitHub Actions cache: a pull request reads the default branch's scope and its own `<scope>-pr`, and writes nothing unless `pull-request-cache` is `write`, which writes only `<scope>-pr`. So a pull request never writes a layer the deploy reads. A push to the default branch reads and writes only `<scope>`. Exporting the layers a change rebuilt took 85–93 s of a 126–135 s build in two monorepos, which is why a pull request skips it by default. A check that must run against the image's own install, such as `underpin-checks imports` from `@underpin/checks`, stays in the Dockerfile as a `RUN` step, where it fails this build.
- `openapi-diff.yml` shows a pull request's changes to a public OpenAPI spec without a generated spec in Git. It runs `generate` on the pull request's merge commit and on its base commit, compares the two specs with [oasdiff](https://github.com/oasdiff/oasdiff), and keeps one comment on the pull request with a table of the changes. A breaking change fails the run until the pull request has the `api-breaking` label. When the base commit cannot generate a spec, as in the pull request that adds the generator, the comment says so and the run passes. A pull request with no changes gets no comment, but an earlier comment is updated to say so. Nothing is uploaded to oasdiff.com.

### Pinning and permissions

Pin each call to the full commit SHA of an `@underpin/config` release, with the version in a comment, as the release workflows above do:

```yaml
uses: underpinhq/underpin/.github/workflows/quality.yml@<release commit SHA> # @underpin/config@<version>
```

A tag such as `v1` can be moved to another commit, so whoever can push a tag here could change what runs in your CI without a change in your repository. That matters most for a private repository: the called workflow runs with your checkout and your `GITHUB_TOKEN`. A SHA runs exactly the code you reviewed. This repository publishes no moving tag.

Expect no automated update of the pin. Dependabot and Renovate both read reusable workflow references, but they resolve a SHA through version tags such as `v1.2.3`. This repository tags each release `<package>@<version>`, such as `@underpin/config@1.14.0`, which neither tool documents as a version. Bump the pin when you bump `@underpin/config` in `package.json`, which Dependabot and Renovate do update. The tag `@underpin/config@<version>` points at the release commit:

```bash
git ls-remote https://github.com/underpinhq/underpin "refs/tags/@underpin/config@<version>"
```

`quality.yml` and `docker-image.yml` need `contents: read` and nothing else: the Actions cache uses the runner's own token. `openapi-diff.yml` also needs `pull-requests: write` to comment. Only its last job gets that permission, and that job runs none of the pull request's code. A called workflow can never get more permissions than the calling job grants. No workflow takes secrets, so never pass `secrets: inherit`. A private repository must allow reusable workflows from `underpinhq/underpin` under *Settings*, then *Actions*, then *General*.

### Inputs

`quality.yml`:

| Input | Default | Use |
| --- | --- | --- |
| `commands` | type check, `bun-canary lint`, oxfmt, Knip, `bun test --parallel` | One command per line. A blank line or a `#` line is skipped |
| `bun-version`, `bun-version-file` | `packageManager` in `package.json` | The Bun version. The file is read only when `bun-version` is empty |
| `bun-canary-version` | `1.4.5-canary.20261209.1` | An exact Bun canary from npm, installed as `bun-canary` when a command names it. Empty installs none |
| `node-version` | none | Installs Node.js next to Bun |
| `install-command` | `bun install --frozen-lockfile` | Retried three times |
| `env` | none | `NAME=value` lines for every command. Plain values only: inputs are never masked |
| `postgres-image` | none | Runs Postgres beside the job and sets `DATABASE_URL=postgresql://ci:ci@127.0.0.1:5432/ci` |
| `cache-path` | none | Paths restored and saved around the commands, such as `.turbo` |
| `fetch-depth` | `1` | Commits to fetch. `0` fetches the whole history, which `bun test --changed` needs to compare with the base branch |
| `runs-on`, `timeout-minutes` | `ubuntu-latest`, `15` | The runner and its limit |

`docker-image.yml`:

| Input | Default | Use |
| --- | --- | --- |
| `cache-scope` | required | The image's scope on the default branch. Give the deploy's build the same scope |
| `file`, `context`, `target` | `Dockerfile`, `.`, last stage | What to build |
| `platforms` | the runner's own | Such as `linux/amd64` |
| `build-args` | none | `NAME=value` lines. Plain values only |
| `cache-mode` | `max` | `max` also caches the build stages, `min` only the final image's layers |
| `pull-request-cache` | `read` | `write` lets a pull request write its layers to `<scope>-pr`, so its next run reuses them, at the cost of the export on every run |
| `runs-on`, `timeout-minutes` | `ubuntu-latest`, `15` | The runner and its limit |

`openapi-diff.yml`:

| Input | Default | Use |
| --- | --- | --- |
| `generate` | required | Writes the spec, as JSON or YAML, to the absolute path in `$OPENAPI_SPEC`. Runs with `bash` from the root of each checkout |
| `ignore-file` | none | An oasdiff file of breaking changes to accept, such as `GET /key api path removed without deprecation`, read from the pull request's checkout |
| `breaking-label` | `api-breaking` | The pull request label that accepts breaking changes |
| `bun-version`, `bun-version-file` | `packageManager` in `package.json` | The Bun version, read from the pull request's checkout |
| `install-command` | `bun install --frozen-lockfile` | Runs in each checkout. Retried three times |
| `env` | none | `NAME=value` lines for the install and `generate`. Plain values only |
| `runs-on`, `timeout-minutes` | `ubuntu-latest`, `15` | The runner and the limit of each job |

### Callers

A monorepo with its own runner, a path filter and an image deploy that writes the `api` scope:

```yaml
# .github/workflows/ci.yml
on:
  pull_request:
    types: [opened, synchronize, reopened, ready_for_review]
  workflow_call:

permissions:
  contents: read

jobs:
  static:
    needs: changes
    uses: underpinhq/underpin/.github/workflows/quality.yml@<release commit SHA> # @underpin/config@<version>
    with:
      runs-on: ${{ vars.CI_RUNNER || 'ubuntu-latest' }}
      timeout-minutes: 10
      commands: |
        bun run check-types
        bun-canary lint --no-script --max-warnings=0 .
        bunx oxfmt --check .
        bun run lint:checks
        bun run lint:sql
        bun run lint:components
        bun run lint:compose-xml
        bun run lint:knip
        bun run --cwd apps/web bundle:report | tee -a "$GITHUB_STEP_SUMMARY"
        bun run --cwd apps/www build
        docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:1.7.12 -color

  build:
    needs: changes
    if: github.event_name == 'pull_request' && needs.changes.outputs.scope == 'full'
    uses: underpinhq/underpin/.github/workflows/docker-image.yml@<release commit SHA> # @underpin/config@<version>
    with:
      file: apps/api/Dockerfile
      cache-scope: api
      runs-on: ${{ vars.CI_RUNNER || 'ubuntu-latest' }}
```

A monorepo whose checks sit in one `quality` script, with a Turborepo cache and build-time variables:

```yaml
jobs:
  quality:
    uses: underpinhq/underpin/.github/workflows/quality.yml@<release commit SHA> # @underpin/config@<version>
    with:
      cache-path: .turbo
      env: |
        VITE_BASE_URL=http://localhost:6273
        VITE_API_URL=http://localhost:6271
      commands: |
        bun run quality

  build-api:
    if: github.event_name == 'pull_request'
    uses: underpinhq/underpin/.github/workflows/docker-image.yml@<release commit SHA> # @underpin/config@<version>
    with:
      file: apps/api/Dockerfile
      cache-scope: revinel-api
      cache-mode: min
      platforms: linux/amd64
```

An app whose tests need Postgres:

```yaml
jobs:
  check:
    if: github.event_name != 'pull_request' || !github.event.pull_request.draft
    uses: underpinhq/underpin/.github/workflows/quality.yml@<release commit SHA> # @underpin/config@<version>
    with:
      postgres-image: postgres:17-alpine
      timeout-minutes: 10
      commands: |
        bun run check-types
        bun-canary lint --no-script --max-warnings=0 .
        bunx oxfmt --check .
        bun run lint:checks
        bun run lint:components
        bun run lint:knip
        bun run --cwd apps/edge bundle
        bun test --parallel
```

Each repository keeps its own scripts, so a check the shared tools do not cover stays a line of its own. `lint:checks` above is a script that runs `underpin-checks all`, with `@underpin/checks` in `devDependencies`. Call a tool through `bun run` or a package it installs. A bare `bunx <name>` of a tool the repository does not install downloads the npm package with that exact name, which may not be the tool's.

A job that calls a reusable workflow cannot add steps of its own. A step that needs an action stays in a job of the caller's.

An API contract check in its own file, so adding or removing the label runs only this check again:

```yaml
# .github/workflows/api-contract.yml
on:
  pull_request:
    types: [opened, synchronize, reopened, labeled, unlabeled]

permissions:
  contents: read

concurrency:
  group: api-contract-${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  openapi:
    permissions:
      contents: read
      pull-requests: write
    uses: underpinhq/underpin/.github/workflows/openapi-diff.yml@<release commit SHA> # @underpin/config@<version>
    with:
      generate: bun run --cwd apps/api openapi:write "$OPENAPI_SPEC"
      ignore-file: apps/api/oasdiff-ignore.txt
```

Re-running a failed run after adding the label also passes, because the run reads the labels when it ends.

## Agentic Coding

### Skills

This package includes agent skills for code formatting, testing, and commit conventions.

**Available skills:**
- `formatting` - Code formatting rules not handled by auto-formatters (arrow functions, exports, types, naming, comments, JSX)
- `testing` - Best practices, structure, coverage categories, and formatting conventions for writing tests
- `commits` - Conventional commit types, scopes, and message formatting guidelines
- `dependencies` - Safely upgrade project dependencies to their latest versions across workspaces
- `dhh` - DHH-style code review for TypeScript/React - direct, opinionated, allergic to over-engineering

Install all skills using [skills.sh](https://skills.sh):

```bash
npx skills add underpinhq/underpin
```

Or install individual skills:

```bash
npx skills add underpinhq/underpin --skill formatting
npx skills add underpinhq/underpin --skill testing
npx skills add underpinhq/underpin --skill commits
```
