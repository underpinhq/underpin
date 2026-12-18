# Underpin

The source monorepo of the `@underpin` npm packages. Bun workspaces and Turborepo, one package per directory in `packages/`.

Every package except `ui` and `config` turns on `isolatedDeclarations`, so tsdown can emit its declarations without type-checking. Every export in those packages carries an explicit type.

## Where each package is developed

Every package is developed here, by pull request, and so are the root files (this file, `package.json`, `bun.lock`, the workflows, the configs).

`packages/ui` (`@underpin/ui`) was developed in Highseat up to 2.38.0 and synced here. It moved with its git history: `git log --follow` and `git blame` on a UI file reach the Highseat commits. Its rules for components, tokens, building and changeset notes are in `packages/ui/AGENTS.md`, and its design rules in `packages/ui/DESIGN.md`.

Highseat, Slype and the other products install `@underpin/ui` from npm, so a UI change reaches them through a release and a version bump in each product.

## Trying an unreleased UI build in a product

A product tries a UI change before it is released by linking this repository's built package.

1. At the repository root, run `bun install`.
2. In `packages/ui`, run `bun run build` once, so `dist/package.json` exists.
3. In `packages/ui/dist`, run `bun link` once. It registers the built folder as `@underpin/ui`.
4. In `packages/ui`, keep `bun run dev` running. It rebuilds `dist` on every change and rewrites `dist/package.json`, which the watch build deletes on its own.
5. In the product, run `bun link @underpin/ui`, then restart its dev server.

A Vite product needs `resolve.dedupe` for React and the package's other runtime peers, or the linked build loads a second React and fails with "Cannot read properties of null (reading 'useRef')". Highseat's `apps/web/vite.config.ts` is the example.

To stop, run `bun unlink` in `packages/ui/dist`, then `bun install` in the product to go back to the npm release.

## Extracting code into a package

Moving product code into a package here, new or existing, must make the products smaller. A move that does not shrink them stays in the products.

- **An extraction moves behavior that already works, unchanged.** It gets its own pull request here and its own pull request in each adopter. New features, bug fixes and their tests go in separate pull requests, before or after the move. When adopters behave differently, the package takes one adopter's behavior, and switching the others to it is a separate pull request.
- **The pull request here counts handwritten runtime lines before and after**, for the package and for each adopter, measured from adopter switches built against the packed package. Each adopter's pull request repeats its own row. Count non-blank lines that are not comments. Tests, generated files, migrations, docs and config go in a second table, so they cannot hide a runtime change.
- **Each adopter's handwritten runtime lines go down.** Glue code that stays in an adopter is listed with the reason it belongs there, such as a permission check or a schema the package cannot know.
- **Package code counts once across all adopters.** The package plus all adopters must shrink in total, and the pull request states how many lines the next adopter would write.

## Checks

Every pull request requires the `polish` skill. Run it before opening the pull request and report the commit range and final commit. Before merging, check that the report covers the current head. Rerun `polish` on any later commits, including review fixes and merges from the base branch. After a rebase, rerun it on the whole branch.

```bash
bun run lint:check
bun run lint:checks
bun run lint:knip
bun run format:check
bun run check-types
bun run test
bun run build
```

`lint:check` runs oxlint twice: over the whole repository, then type-aware over `packages/ui`, which has stricter rules than the other packages. `lint:checks` runs the `@underpin/checks` checks in `underpin.config.ts`, and `lint:knip` runs Knip on `packages/ui`.

`bun run test` runs `bun test --parallel` from the root, across every package. It spreads the test files over one worker process per CPU, and each file gets a fresh global scope, which the happy-dom suites in `packages/ui` need. `--parallel` implies `--isolate`.

## Releasing

Releases use Changesets. Pushing to `main` never publishes a package that has no new version.

1. **A PR that changes what a package ships carries a changeset.** Run `bunx changeset`, pick the package and the bump, and write the entry for the people who use the package. It lands in that package's `CHANGELOG.md` and in its GitHub Release.
2. **Pick the bump by its effect on existing users.** A fix is a patch. A new export, option or command is a minor. A removed or renamed export, a changed signature or return value, or any change that makes a working setup fail is a major. One exception: removing or renaming an export, prop or option that no product uses is a minor. Search every product that installs the package before you choose it, list the products you searched in the pull request, and start the changeset with "Breaking:" anyway, so a project outside that list still learns what to change.
3. **A change that ships nothing needs no changeset.** That covers tests, stories, the Storybook config, Markdown files and the root configs and workflows. CI runs `bunx changeset status --since=origin/main` only when a pull request changes a file in `packages/` other than a `*.md`, `*.test.ts`, `*.test.tsx` or `*.stories.tsx` file or a file in a package's `.storybook` folder. That command counts any such file as a change to its package, so a change that ships nothing there, such as a script or a test fixture, carries an empty changeset (`bunx changeset add --empty`).
4. **`release.yml` versions and publishes.** While changesets are pending, its `version` job opens or updates the "Version Packages" PR. Merging that PR bumps the versions on `main`. Its `release` job then runs `underpin publish`, which publishes every version listed in `underpin.release.json` that is not on npm yet, and creates one GitHub Release per package version, tagged `<name>@<version>`.

Rules:

- **Never publish by hand.** npm accepts only trusted publishing from this repository's `release.yml`. Renaming `release.yml` breaks publishing until each package's trusted publisher on npmjs.com names the new file.
- **A package publishes only when `underpin.release.json` lists it and its `package.json` is not private.** A new package starts unlisted. Before it is listed, its name needs a placeholder version on npm and a trusted publisher pointing at `underpinhq/underpin` and `release.yml`. A new package that already carries a changeset stays public in `package.json`: Changesets skips a private package, and its changeset would reopen an empty "Version Packages" pull request on every push. Leaving it out of `underpin.release.json` keeps it unpublished.
- **The release tooling is this repository's own `packages/config`.** The root depends on it with `workspace:*`, the lint, format and commit configs import its source, and `release.yml` calls `public-version.yml` and `public-release.yml` by path. A release therefore runs the workflow files and the CLI build of the commit being released.
- **The reusable workflows live in this repository's `.github/workflows`**: `public-sync.yml`, `public-release.yml` and `public-version.yml` for releases, and `quality.yml`, `docker-image.yml` and `openapi-diff.yml` for pull request checks. `ci.yml` calls the last three by path, against `.github/fixtures`, so a pull request that breaks one fails here. GitHub only calls a reusable workflow from that directory, so they sit at the root, not in `packages/config`. They ship with `@underpin/config`: a change to one needs a changeset for `@underpin/config`, which CI cannot detect, because the files sit outside the package. Other repositories call them, some with publishing rights and a deploy key, so every action in them is pinned to a full commit SHA.
