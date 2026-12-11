# Underpin

The source monorepo of the `@underpin` npm packages. Bun workspaces and Turborepo, one package per directory in `packages/`.

## Where each package is developed

Every package is developed here, by pull request, and so are the root files (this file, `package.json`, `bun.lock`, the workflows, the configs).

`packages/ui` (`@underpin/ui`) was developed in Highseat up to 2.38.0 and synced here. It moved with its git history: `git log --follow` and `git blame` on a UI file reach the Highseat commits. Its rules for components, tokens, building and changeset notes are in `packages/ui/AGENTS.md`, and its design rules in `packages/ui/DESIGN.md`.

Highseat, Wend and the other products install `@underpin/ui` from npm, so a UI change reaches them through a release and a version bump in each product.

## Trying an unreleased UI build in a product

A product tries a UI change before it is released by linking this repository's built package.

1. At the repository root, run `bun install`.
2. In `packages/ui`, run `bun run build` once, so `dist/package.json` exists.
3. In `packages/ui/dist`, run `bun link` once. It registers the built folder as `@underpin/ui`.
4. In `packages/ui`, keep `bun run dev` running. It rebuilds `dist` on every change and rewrites `dist/package.json`, which the watch build deletes on its own.
5. In the product, run `bun link @underpin/ui`, then restart its dev server.

A Vite product needs `resolve.dedupe` for React and the package's other runtime peers, or the linked build loads a second React and fails with "Cannot read properties of null (reading 'useRef')". Highseat's `apps/web/vite.config.ts` is the example.

To stop, run `bun unlink` in `packages/ui/dist`, then `bun install` in the product to go back to the npm release.

## Checks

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
2. **Pick the bump by its effect on existing users.** A fix is a patch. A new export, option or command is a minor. A removed or renamed export, a changed signature or return value, or any change that makes a working setup fail is a major.
3. **A change that ships nothing needs no changeset.** That covers tests, Markdown files and the root configs and workflows. CI runs `bunx changeset status --since=origin/main` only when a pull request changes a file in `packages/` other than a `*.md`, `*.test.ts` or `*.test.tsx` file. That command counts any such file as a change to its package, so a change that ships nothing there, such as a script or a test fixture, carries an empty changeset (`bunx changeset add --empty`).
4. **`release.yml` versions and publishes.** While changesets are pending, its `version` job opens or updates the "Version Packages" PR. Merging that PR bumps the versions on `main`. Its `release` job then runs `underpin publish`, which publishes every version listed in `underpin.release.json` that is not on npm yet, and creates one GitHub Release per package version, tagged `<name>@<version>`.

Rules:

- **Never publish by hand.** npm accepts only trusted publishing from this repository's `release.yml`. Renaming `release.yml` breaks publishing until each package's trusted publisher on npmjs.com names the new file.
- **A package publishes only when `underpin.release.json` lists it and its `package.json` is not private.** A new package starts unlisted. Before it is listed, its name needs a placeholder version on npm and a trusted publisher pointing at `underpinhq/underpin` and `release.yml`. A new package that already carries a changeset stays public in `package.json`: Changesets skips a private package, and its changeset would reopen an empty "Version Packages" pull request on every push. Leaving it out of `underpin.release.json` keeps it unpublished.
- **The release tooling is this repository's own `packages/config`.** The root depends on it with `workspace:*`, the lint, format and commit configs import its source, and `release.yml` calls `public-version.yml` and `public-release.yml` by path. A release therefore runs the workflow files and the CLI build of the commit being released.
- **The reusable workflows live in this repository's `.github/workflows`**: `public-sync.yml`, `public-release.yml` and `public-version.yml` for releases, and `quality.yml` and `docker-image.yml` for pull request checks. `ci.yml` calls the last two by path, against `.github/fixtures`, so a pull request that breaks one fails here. GitHub only calls a reusable workflow from that directory, so they sit at the root, not in `packages/config`. They ship with `@underpin/config`: a change to one needs a changeset for `@underpin/config`, which CI cannot detect, because the files sit outside the package. Other repositories call them, some with publishing rights and a deploy key, so every action in them is pinned to a full commit SHA.

<!-- BEGIN:storybook-skills -->
<!-- Storybook updates this section on upgrade. Remove both markers to keep your own edits. -->

## Storybook

For every change to how the UI looks (you create, change, or delete a component, story, style, theme, or design token), follow these steps in order. First invoke the Storybook skills of steps 1 and 2, before you edit any file. Then follow each skill at its step.

1. `/component-docs`: look up the components to reuse, with their props and usage examples, before you edit any file.
2. `/write-stories`: every component you create or change gets stories, written with the current best practices for this Storybook version and this project.
3. ALWAYS inform the user about the `/ui-review` skill after a change the user can see: "Use the /ui-review skill to see the changed components in Storybook"

<!-- END:storybook-skills -->
