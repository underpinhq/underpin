import { existsSync } from "node:fs"
import { basename, dirname, join, resolve } from "node:path"
import { ConfigError } from "./errors.js"
import { isRecord, validateConfig } from "./validate.js"

/**
 * Options shared by every check that searches the tracked files with `git grep`.
 * Paths use git's pathspec syntax, as in `git grep -- <pathspec>`.
 */
export interface GrepCheckOptions {
  paths?: string[] // Pathspecs to search. Each check has its own default.
  exclude?: string[] // Pathspecs to skip, added to the top-level `exclude`.
  allow?: string[] // Extended regular expressions: a matching line passes.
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
export const LEGACY_CONFIG_FILE = "underpin-checks.config.ts"

export interface ConfigFile {
  path: string
  legacy: boolean // The file is `underpin-checks.config.ts`, with the checks config at its top level.
}

/**
 * Returns the config unchanged. It exists so a config file gets type checking and
 * completion without a type annotation.
 */
export function defineConfig(config: UnderpinConfig): UnderpinConfig {
  return config
}

/**
 * Describes the config file at a path given on the command line. Only a file named
 * `underpin-checks.config.ts` reads as the legacy shape.
 */
export function getConfigFile(path: string): ConfigFile {
  return { path: resolve(path), legacy: basename(path) === LEGACY_CONFIG_FILE }
}

/**
 * Finds the config file in the given directory or the closest parent that has one. A
 * directory holding both the new and the legacy file is a config error, since only one of
 * them would run.
 */
export function findConfigFile(directory: string): ConfigFile | undefined {
  let current = resolve(directory)

  while (true) {
    const path = join(current, CONFIG_FILE)
    const legacyPath = join(current, LEGACY_CONFIG_FILE)
    const hasConfig = existsSync(path)
    const hasLegacy = existsSync(legacyPath)

    if (hasConfig && hasLegacy) {
      throw new ConfigError(
        `Both ${CONFIG_FILE} and ${LEGACY_CONFIG_FILE} exist in ${current}. Move the checks into the \`checks\` key of ${CONFIG_FILE} and delete ${LEGACY_CONFIG_FILE}.`,
      )
    }

    if (hasConfig) {
      return { path, legacy: false }
    }

    if (hasLegacy) {
      return { path: legacyPath, legacy: true }
    }

    const parent = dirname(current)

    if (parent === current) {
      return
    }

    current = parent
  }
}

/**
 * Loads a config file and validates its checks config. Bun imports the TypeScript file
 * directly. In `underpin.config.ts` the checks config is the `checks` key, and every other
 * key belongs to another tool, so it is not validated.
 */
export async function loadConfig(file: ConfigFile): Promise<ChecksConfig> {
  let module: { default?: unknown }

  try {
    module = (await import(file.path)) as { default?: unknown }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)

    throw new ConfigError(`Cannot load ${file.path}: ${reason}`)
  }

  if (file.legacy) {
    return validateConfig(module.default)
  }

  if (!isRecord(module.default)) {
    throw new ConfigError("The config file must export a config object as its default export.")
  }

  return validateConfig(module.default.checks ?? {}, "checks")
}
