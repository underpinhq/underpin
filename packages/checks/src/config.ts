import { existsSync } from "node:fs"
import { basename, dirname, join, resolve } from "node:path"
import { ConfigError } from "./errors.js"
import { hasCheckKeys, isRecord, validateConfig } from "./validate.js"

/**
 * Options shared by every check that searches the tracked files with `git grep`.
 * Paths use git's pathspec syntax, as in `git grep -- <pathspec>`.
 */
export interface GrepCheckOptions {
  paths?: string[] // Pathspecs to search. Each check has its own default.
  exclude?: string[] // Pathspecs to skip, added to the top-level `exclude`.
  allow?: string[] // Extended regular expressions: a match one of them overlaps passes.
  message?: string // Replaces the check's default message in the failure output.
  binary?: boolean // Also searches binary files, as `git grep` without `-I`. Defaults to false.
}

export interface CommentsCheckOptions extends GrepCheckOptions {
  prefixes?: string[] // Issue-ID prefixes, such as "HS" for the HS team.
  markers?: string[] // Literal agent markers, matched as written.
}

export interface CustomCheck extends GrepCheckOptions {
  pattern: string // An extended regular expression, as in `git grep -E`.
  paths: string[]
  message: string
  ignoreCase?: boolean
}

export interface NamesCheckOptions {
  projects?: string[] // Globs of the tsconfig.json files to read.
  exclude?: string[] // Globs of files to skip, added to the test files.
  allow?: string[] // "path:functionName" entries that keep their name whatever they return.
}

export interface ImportsCheckOptions {
  entries: string[] // Entry modules, relative to the config file.
}

export interface ChecksConfig {
  exclude?: string[] // Pathspecs every `git grep` check skips.
  comments?: CommentsCheckOptions
  intl?: GrepCheckOptions
  colors?: GrepCheckOptions
  hosts?: GrepCheckOptions
  radius?: GrepCheckOptions
  names?: NamesCheckOptions
  imports?: ImportsCheckOptions
  custom?: Record<string, CustomCheck>
}

/**
 * The whole `underpin.config.ts` file. Each Underpin tool reads its own key and ignores
 * the others, so one file can hold every tool's settings.
 */
export interface UnderpinConfig {
  checks?: ChecksConfig
}

export const CONFIG_FILE = "underpin.config.ts"

// The 0.1 config file, which holds the checks config at its top level.
const LEGACY_CONFIG_FILE = "underpin-checks.config.ts"

export interface LoadedConfig {
  path: string
  config: ChecksConfig
  legacy: boolean // The checks config sits at the top level of the file, as in 0.1.
}

/**
 * Returns the config unchanged. It exists so a config file gets type checking and
 * completion without a type annotation.
 */
export function defineConfig(config: UnderpinConfig): UnderpinConfig
/**
 * @deprecated A checks config at the top level of the file is the 0.1 shape. Move it into
 * the `checks` key of `underpin.config.ts`.
 */
export function defineConfig(config: ChecksConfig): ChecksConfig
export function defineConfig(config: UnderpinConfig | ChecksConfig): UnderpinConfig | ChecksConfig {
  return config
}

async function importConfig(path: string) {
  try {
    const module = (await import(path)) as { default?: unknown }

    return module.default
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)

    throw new ConfigError(`Cannot load ${path}: ${reason}`)
  }
}

/**
 * Reads the checks config from a config file's default export. The shape follows the
 * content: a `checks` key holds the config and every other key belongs to another tool,
 * while check keys at the top level are the 0.1 shape. A file named
 * `underpin-checks.config.ts` is always the 0.1 shape. Returns undefined for a file that
 * holds no checks config at all.
 */
function readConfig(path: string, value: unknown): LoadedConfig | undefined {
  if (!isRecord(value)) {
    throw new ConfigError(`${path} must export a config object as its default export.`)
  }

  if (basename(path) === LEGACY_CONFIG_FILE) {
    return { path, config: validateConfig(value), legacy: true }
  }

  if (Object.hasOwn(value, "checks")) {
    return { path, config: validateConfig(value.checks, "checks"), legacy: false }
  }

  if (hasCheckKeys(value)) {
    return { path, config: validateConfig(value), legacy: true }
  }
}

/**
 * Loads the config file given on the command line. A file that holds no checks config is
 * a config error.
 */
export async function loadConfig(path: string): Promise<LoadedConfig> {
  const absolutePath = resolve(path)
  const loaded = readConfig(absolutePath, await importConfig(absolutePath))

  if (!loaded) {
    throw new ConfigError(`${absolutePath} has no \`checks\` key.`)
  }

  return loaded
}

/**
 * Finds and loads the checks config in the given directory or the closest parent that has
 * one. An `underpin.config.ts` without a `checks` key holds only other tools' settings, so
 * the search continues past it. A directory holding both the new and the legacy file is a
 * config error, since only one of them would run.
 */
export async function findConfig(directory: string): Promise<LoadedConfig | undefined> {
  let current = resolve(directory)

  while (true) {
    const files = [CONFIG_FILE, LEGACY_CONFIG_FILE].map(name => join(current, name))
    const [found, ...others] = files.filter(file => existsSync(file))

    if (others.length > 0) {
      throw new ConfigError(
        `Both ${CONFIG_FILE} and ${LEGACY_CONFIG_FILE} exist in ${current}. Move the checks into the \`checks\` key of ${CONFIG_FILE} and delete ${LEGACY_CONFIG_FILE}.`,
      )
    }

    const loaded = found ? readConfig(found, await importConfig(found)) : undefined

    if (loaded) {
      return loaded
    }

    const parent = dirname(current)

    if (parent === current) {
      return
    }

    current = parent
  }
}
