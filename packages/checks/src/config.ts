import { existsSync } from "node:fs"
import { basename, dirname, join, resolve } from "node:path"
import { ConfigError } from "./errors.js"
import { hasCheckKeys, isRecord, validateConfig } from "./validate.js"

/** Search tracked files with Git pathspecs relative to the config file. */
export interface GrepCheckOptions {
  /** Overrides the default paths for this check. */
  paths?: string[]
  /** Adds to `checks.exclude`. */
  exclude?: string[]
  /** Each extended regular expression exempts only the matches it overlaps. */
  allow?: string[]
  /** Overrides the default finding message. */
  message?: string
  /** Include binary files. Binary matches have no line number. Defaults to false. */
  binary?: boolean
}

export interface CommentsCheckOptions extends GrepCheckOptions {
  /** Issue prefixes such as `HS`. Defaults to none. */
  prefixes?: string[]
  /** Literal strings. Defaults to `["ponytail:"]`. */
  markers?: string[]
}

export interface CustomCheck extends GrepCheckOptions {
  /** Extended regular expression for `git grep -E`. */
  pattern: string
  paths: string[]
  message: string
  ignoreCase?: boolean
}

export interface NamesCheckOptions {
  /** Globs for `tsconfig.json` files. */
  projects?: string[]
  /** Extra globs to skip alongside `*.test.ts` and `*.test.tsx`. */
  exclude?: string[]
  /** Use `path:functionName` to exempt a lookup from the naming rule. */
  allow?: string[]
}

export interface ImportsCheckOptions {
  /** At least one entry module, relative to the config file. */
  entries: string[]
}

export interface ChecksConfig {
  /** Git pathspecs to skip in every pattern check. */
  exclude?: string[]
  comments?: CommentsCheckOptions
  intl?: GrepCheckOptions
  colors?: GrepCheckOptions
  hosts?: GrepCheckOptions
  radius?: GrepCheckOptions
  names?: NamesCheckOptions
  imports?: ImportsCheckOptions
  custom?: Record<string, CustomCheck>
}

/** Each tool reads only its own key in `underpin.config.ts`. */
export interface UnderpinConfig {
  checks?: ChecksConfig
}

export const CONFIG_FILE = "underpin.config.ts"

const LEGACY_CONFIG_FILE = "underpin-checks.config.ts"

export interface LoadedConfig {
  path: string
  config: ChecksConfig
  legacy: boolean
}

/** Get type checking and completion without annotating the config. Returns it unchanged. */
export function defineConfig(config: UnderpinConfig): UnderpinConfig
/** @deprecated Move top-level checks under `checks` in `underpin.config.ts`. */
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

function readConfig(path: string, value: unknown): LoadedConfig | undefined {
  if (!isRecord(value)) {
    throw new ConfigError(`${path} must export a config object as its default export.`)
  }

  // The legacy filename implies top-level checks even for an empty export.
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

export async function loadConfig(path: string): Promise<LoadedConfig> {
  const absolutePath = resolve(path)
  const loaded = readConfig(absolutePath, await importConfig(absolutePath))

  if (!loaded) {
    throw new ConfigError(`${absolutePath} has no \`checks\` key.`)
  }

  return loaded
}

// Skip files that contain only settings for other Underpin tools.
export async function findConfig(directory: string): Promise<LoadedConfig | undefined> {
  let current = resolve(directory)

  while (true) {
    const files = [CONFIG_FILE, LEGACY_CONFIG_FILE].map(name => join(current, name))
    const [found, ...others] = files.filter(file => existsSync(file))

    // Picking one file would silently skip the checks in the other.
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
