import { existsSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { ConfigError } from "./errors.js"
import { validateConfig } from "./validate.js"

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

export const CONFIG_FILE = "underpin-checks.config.ts"

/**
 * Returns the config unchanged. It exists so a config file gets type checking and
 * completion without a type annotation.
 */
export function defineConfig(config: ChecksConfig): ChecksConfig {
  return config
}

/**
 * Finds the config file in the given directory or the closest parent that has one.
 */
export function findConfigFile(directory: string): string | undefined {
  let current = resolve(directory)

  while (true) {
    const candidate = join(current, CONFIG_FILE)

    if (existsSync(candidate)) {
      return candidate
    }

    const parent = dirname(current)

    if (parent === current) {
      return
    }

    current = parent
  }
}

/**
 * Loads and validates a config file. Bun imports the TypeScript file directly.
 */
export async function loadConfig(path: string): Promise<ChecksConfig> {
  let module: { default?: unknown }

  try {
    module = (await import(path)) as { default?: unknown }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)

    throw new ConfigError(`Cannot load ${path}: ${reason}`)
  }

  return validateConfig(module.default)
}
