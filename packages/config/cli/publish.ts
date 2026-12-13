import { access, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { runCommand } from "./command.ts"
import type { ReleaseTag } from "./config.ts"
import { GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_TOKEN } from "./env.ts"
import type { GitHubClient, GitHubRelease } from "./github.ts"
import {
  createGitHubRelease,
  hasGitHubCommit,
  hasGitHubRelease,
  parseGitHubRepository,
} from "./github.ts"
import { formatJson, readJson } from "./json.ts"
import type { PackageJson } from "./prepare-package.ts"
import {
  getWorkspaceVersions,
  hasWorkspaceRange,
  resolveManifestWorkspaceRanges,
} from "./prepare-package.ts"

export interface PublishTarget {
  directory: string // Usually `dist` or the package root.
  name: string
  version: string
  changelog?: string // Only the section for this version.
}

export interface PublishDecision extends PublishTarget {
  tag: string // The npm dist-tag.
  skip: boolean // This exact version is already on npm.
}

export interface PlannedRelease<T extends PublishTarget = PublishTarget> extends GitHubRelease {
  targets: T[]
}

export interface Registry {
  isPublished(name: string, version: string): Promise<boolean>
  getLatestVersion(name: string): Promise<string | undefined>
  getGitHead(name: string, version: string): Promise<string | undefined>
}

export interface ReleaseSources {
  headCommit: string
  registry: Registry
  hasCommit(sha: string): Promise<boolean>
}

interface PublishOptions {
  root: string
  packagesDir: string
  packages: string[]
  publishDir?: string
  releaseTag?: ReleaseTag
  dryRun: boolean
  registry?: Registry
}

// Minimum for npm trusted publishing.
const MINIMUM_NPM_VERSION = "11.5.1"

function parseVersionNumbers(version: string): number[] {
  const [release = ""] = version.split("-")
  return release.split(".").map(Number)
}

export function isVersionAtLeast(version: string, minimum: string): boolean {
  const actual = parseVersionNumbers(version)
  const required = parseVersionNumbers(minimum)

  for (let index = 0; index < required.length; index++) {
    const difference = (actual[index] ?? 0) - (required[index] ?? 0)
    if (difference !== 0) return difference > 0
  }

  return true
}

// Backports use `latest-<major>` to keep `latest` on the newer release.
// npm rejects numeric tags, so `1.2.3-0` uses `next`.
export function getDistTag(version: string, latestVersion?: string): string {
  const [release = ""] = version.split("+")
  const dashIndex = release.indexOf("-")

  if (dashIndex === -1) {
    if (!latestVersion || isVersionAtLeast(release, latestVersion)) return "latest"

    const [major] = parseVersionNumbers(release)
    return `latest-${major}`
  }

  const [identifier = ""] = release.slice(dashIndex + 1).split(".")

  return /^\d*$/.test(identifier) ? "next" : identifier
}

export function getChangelogSection(changelog: string, version: string): string | undefined {
  const lines = changelog.split("\n")
  const heading = /^##\s+\[?v?([^\s\]]+)\]?/
  const start = lines.findIndex(line => heading.exec(line)?.[1] === version)

  if (start === -1) return

  const end = lines.findIndex((line, index) => index > start && /^##?\s/.test(line))
  const section = lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join("\n")
    .trim()

  return section || undefined
}

// `npm view` can miss a version another run just published or staged.
export function isPublishConflict(output: string): boolean {
  return /\bE409\b|\bEPUBLISHCONFLICT\b|cannot publish over (?:the )?previously (?:published|staged)/i.test(
    output,
  )
}

async function exists(file: string): Promise<boolean> {
  return access(file).then(
    () => true,
    () => false,
  )
}

async function resolvePublishDirectory(packageDirectory: string, publishDir?: string) {
  if (publishDir !== undefined) return path.join(packageDirectory, publishDir)

  const distDirectory = path.join(packageDirectory, "dist")
  return (await exists(path.join(distDirectory, "package.json"))) ? distDirectory : packageDirectory
}

async function readChangelog(packageDirectory: string, version: string) {
  const changelog = await readFile(path.join(packageDirectory, "CHANGELOG.md"), "utf8").catch(
    () => undefined,
  )

  return changelog === undefined ? undefined : getChangelogSection(changelog, version)
}

/**
 * npm ships `workspace:` ranges verbatim, which breaks installs outside the workspace.
 * Resolve them before publishing and restore the original manifest even on failure.
 */
export async function withPublishableManifest<T>(
  directory: string,
  run: () => T | Promise<T>,
): Promise<T> {
  const manifestPath = path.join(directory, "package.json")
  const original = await readFile(manifestPath, "utf8")
  const manifest = JSON.parse(original) as PackageJson

  if (!hasWorkspaceRange(manifest)) return run()

  const resolved = resolveManifestWorkspaceRanges(manifest, await getWorkspaceVersions(directory))
  await writeFile(manifestPath, formatJson(resolved), "utf8")

  try {
    return await run()
  } finally {
    await writeFile(manifestPath, original, "utf8")
  }
}

export async function readPublishTargets(
  root: string,
  packagesDir: string,
  packages: string[],
  publishDir?: string,
): Promise<PublishTarget[]> {
  const targets: PublishTarget[] = []

  for (const packageName of packages) {
    const packageDirectory = path.join(root, packagesDir, packageName)
    const directory = await resolvePublishDirectory(packageDirectory, publishDir)
    const manifestPath = path.join(directory, "package.json")
    let manifest: PackageJson

    try {
      manifest = await readJson<PackageJson>(manifestPath)
    } catch {
      throw new Error(`${path.relative(root, manifestPath)} not found. Build the package first.`)
    }

    if (!manifest.name || !manifest.version) {
      throw new Error(`${path.relative(root, manifestPath)} has no name or version.`)
    }

    if (manifest.private) {
      throw new Error(`${path.relative(root, manifestPath)} is private and cannot be published.`)
    }

    const changelog = await readChangelog(packageDirectory, manifest.version)

    targets.push({ directory, name: manifest.name, version: manifest.version, changelog })
  }

  return targets
}

export async function planPublish(
  targets: PublishTarget[],
  registry: Registry,
): Promise<PublishDecision[]> {
  const decisions: PublishDecision[] = []

  for (const target of targets) {
    const skip = await registry.isPublished(target.name, target.version)
    const latestVersion = skip ? undefined : await registry.getLatestVersion(target.name)

    decisions.push({ ...target, tag: getDistTag(target.version, latestVersion), skip })
  }

  return decisions
}

export function getReleaseNotes(targets: PublishTarget[]): string {
  if (!targets.some(target => target.changelog)) {
    return targets.map(target => `- ${target.name}@${target.version}\n`).join("")
  }

  if (targets.length === 1) return `${targets[0]?.changelog ?? ""}\n`

  return targets
    .map(
      target =>
        `## ${target.name}@${target.version}\n\n${target.changelog ?? "No changes listed."}\n`,
    )
    .join("\n")
}

export function getDefaultReleaseTag(packages: string[]): ReleaseTag {
  return packages.length === 1 ? "version" : "package"
}

// Use the configured tag scheme so retries produce the same tags as packages change.
export function getReleases<T extends PublishTarget>(
  targets: T[],
  releaseTag: ReleaseTag,
): PlannedRelease<T>[] {
  if (releaseTag === "package") {
    return targets.map(target => ({
      tag: `${target.name}@${target.version}`,
      notes: getReleaseNotes([target]),
      prerelease: target.version.includes("-"),
      targets: [target],
    }))
  }

  const versions = [...new Set(targets.map(target => target.version))]
  const [version] = versions

  if (version === undefined) return []

  if (versions.length > 1) {
    throw new Error(
      `releaseTag "version" needs every package at one version, found ${versions.join(", ")}. Release the packages in lockstep or set releaseTag to "package".`,
    )
  }

  return [
    {
      tag: `v${version}`,
      notes: getReleaseNotes(targets),
      prerelease: version.includes("-"),
      targets,
    },
  ]
}

// For a release already on npm, all packages must share a `gitHead` in this repository.
// Guessing HEAD could tag the wrong commit.
export async function findReleaseCommit(
  release: PlannedRelease<PublishDecision>,
  sources: ReleaseSources,
): Promise<string | undefined> {
  if (release.targets.some(target => !target.skip)) return sources.headCommit

  const gitHeads = new Set<string | undefined>()

  for (const { name, version } of release.targets) {
    gitHeads.add(await sources.registry.getGitHead(name, version))
  }

  const [gitHead] = gitHeads

  if (gitHeads.size !== 1 || !gitHead) return

  return (await sources.hasCommit(gitHead)) ? gitHead : undefined
}

const npmRegistry: Registry = {
  async isPublished(name, version) {
    const result = runCommand("npm", ["view", `${name}@${version}`, "version"])

    if (result.status === 0) return result.stdout.trim() !== ""
    if (/\bE404\b/.test(result.stderr)) return false

    throw new Error(`npm view ${name}@${version} failed:\n${result.stderr.trim()}`)
  },

  async getLatestVersion(name) {
    const result = runCommand("npm", ["view", name, "dist-tags.latest"])

    if (result.status === 0) return result.stdout.trim() || undefined
    if (/\bE404\b/.test(result.stderr)) return

    throw new Error(`npm view ${name} failed:\n${result.stderr.trim()}`)
  },

  async getGitHead(name, version) {
    const result = runCommand("npm", ["view", `${name}@${version}`, "gitHead"])

    return result.status === 0 ? result.stdout.trim() || undefined : undefined
  },
}

function getNpmVersion(): string {
  return runCommand("npm", ["--version"]).stdout.trim()
}

function getGitHubClient(root: string): GitHubClient {
  const repository =
    GITHUB_REPOSITORY ??
    parseGitHubRepository(runCommand("git", ["remote", "get-url", "origin"], { cwd: root }).stdout)

  if (!repository) {
    throw new Error("Cannot tell the GitHub repository. Set GITHUB_REPOSITORY to owner/name.")
  }

  if (!GITHUB_TOKEN) {
    throw new Error("GITHUB_TOKEN (or GH_TOKEN) is not set. It is needed to create the release.")
  }

  return { repository, token: GITHUB_TOKEN }
}

function getHeadCommit(root: string): string {
  return GITHUB_SHA ?? runCommand("git", ["rev-parse", "HEAD"], { cwd: root }).stdout.trim()
}

export async function publish(options: PublishOptions): Promise<void> {
  const { root, packagesDir, packages, publishDir, dryRun, registry = npmRegistry } = options
  const releaseTag = options.releaseTag ?? getDefaultReleaseTag(packages)
  const targets = await readPublishTargets(root, packagesDir, packages, publishDir)

  // Check versions and credentials before the first publish to avoid a partial release.
  getReleases(targets, releaseTag)

  const npmVersion = getNpmVersion()

  if (!isVersionAtLeast(npmVersion, MINIMUM_NPM_VERSION)) {
    const message = `npm ${npmVersion} is too old for trusted publishing. It needs npm ${MINIMUM_NPM_VERSION} or newer: run "npm install -g npm@11".`

    if (!dryRun) throw new Error(message)
    console.warn(`warning: ${message}`)
  }

  const client = dryRun ? undefined : getGitHubClient(root)
  const decisions = await planPublish(targets, registry)
  let published = 0

  for (const decision of decisions) {
    const label = `${decision.name}@${decision.version}`

    if (decision.skip) {
      console.log(`skip ${label}: already on npm`)
      continue
    }

    if (dryRun) {
      console.log(`would publish ${label} (dist-tag: ${decision.tag})`)
      published++
      continue
    }

    console.log(`publishing ${label} (dist-tag: ${decision.tag})`)

    // Trusted publishing supplies credentials. Require provenance even if npm would omit it.
    const args = ["publish", "--access", "public", "--tag", decision.tag, "--provenance"]
    const result = await withPublishableManifest(decision.directory, () =>
      runCommand("npm", args, { cwd: decision.directory }),
    )

    process.stdout.write(result.stdout)
    process.stderr.write(result.stderr)

    if (result.status !== 0) {
      if (!isPublishConflict(result.stderr)) throw new Error(`npm publish failed for ${label}.`)

      console.log(`skip ${label}: already on npm`)
      decision.skip = true
      continue
    }

    published++
  }

  if (!published) console.log("nothing to publish: every version is already on npm")

  // Include skipped versions so a retry can recover a missing GitHub release.
  for (const release of getReleases(decisions, releaseTag)) {
    if (!client) {
      if (release.targets.some(target => !target.skip)) {
        console.log(`would create release ${release.tag} unless it exists`)
      }
      continue
    }

    if (await hasGitHubRelease(client, release.tag)) {
      console.log(`release ${release.tag} already exists, skipping`)
      continue
    }

    const commit = await findReleaseCommit(release, {
      headCommit: getHeadCommit(root),
      registry,
      hasCommit: sha => hasGitHubCommit(client, sha),
    })

    if (!commit) {
      console.log(`skip release ${release.tag}: npm has no gitHead from this repository`)
      continue
    }

    await createGitHubRelease(client, release, commit)
    console.log(`created release ${release.tag}`)
  }
}
