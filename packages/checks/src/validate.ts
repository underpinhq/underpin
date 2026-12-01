import type { BuiltInCheckName } from "./checks.js"
import { BUILT_IN_CHECKS } from "./checks.js"
import type { ChecksConfig } from "./config.js"
import { ConfigError } from "./errors.js"

type OptionType = "string" | "string[]" | "boolean"

type Schema = Record<string, OptionType>

const GREP_SCHEMA: Schema = {
  paths: "string[]",
  exclude: "string[]",
  allow: "string[]",
  message: "string",
  binary: "boolean",
}

const CHECK_SCHEMAS: Record<BuiltInCheckName, Schema> = {
  comments: { ...GREP_SCHEMA, prefixes: "string[]", markers: "string[]" },
  intl: GREP_SCHEMA,
  colors: GREP_SCHEMA,
  hosts: GREP_SCHEMA,
  radius: GREP_SCHEMA,
  names: { projects: "string[]", exclude: "string[]", allow: "string[]" },
  imports: { entries: "string[]" },
}

const REQUIRED_OPTIONS: Partial<Record<BuiltInCheckName, string[]>> = { imports: ["entries"] }

const CUSTOM_SCHEMA: Schema = { ...GREP_SCHEMA, pattern: "string", ignoreCase: "boolean" }

const TOP_LEVEL_KEYS = new Set<string>(["exclude", "custom", ...BUILT_IN_CHECKS])

const TYPE_NAMES: Record<OptionType, string> = {
  string: "a non-empty string",
  "string[]": "an array of non-empty strings",
  boolean: "true or false",
}

/**
 * Returns whether an object has a top-level key of a checks config, such as `hosts`.
 */
export function hasCheckKeys(value: Record<string, unknown>): boolean {
  return Object.keys(value).some(key => TOP_LEVEL_KEYS.has(key))
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0
}

function hasType(value: unknown, type: OptionType) {
  if (type === "boolean") {
    return typeof value === "boolean"
  }

  if (type === "string") {
    return isNonEmptyString(value)
  }

  return Array.isArray(value) && value.every(isNonEmptyString)
}

/**
 * Checks one options object against its schema: every key known, every value of its type,
 * and every required key present.
 */
function validateOptions(path: string, value: unknown, schema: Schema, required: string[] = []) {
  if (!isRecord(value)) {
    throw new ConfigError(`\`${path}\` must be an object.`)
  }

  for (const [key, option] of Object.entries(value)) {
    const type = schema[key]

    if (!type) {
      throw new ConfigError(`Unknown option \`${path}.${key}\`.`)
    }

    if (option !== undefined && !hasType(option, type)) {
      throw new ConfigError(`\`${path}.${key}\` must be ${TYPE_NAMES[type]}.`)
    }
  }

  for (const key of required) {
    if (value[key] === undefined) {
      throw new ConfigError(`\`${path}.${key}\` is required.`)
    }
  }
}

/**
 * Returns the value as a config, or throws a `ConfigError` naming the first key or option
 * that no check reads, which is usually a typo, or that has the wrong type. `root` is the
 * key that holds the checks config, such as `checks` in `underpin.config.ts`, and prefixes
 * every name in an error.
 */
export function validateConfig(value: unknown, root?: string): ChecksConfig {
  function at(key: string) {
    return root ? `${root}.${key}` : key
  }

  if (!isRecord(value)) {
    throw new ConfigError(
      root
        ? `\`${root}\` must be an object.`
        : "The config file must export a config object as its default export.",
    )
  }

  for (const key of Object.keys(value)) {
    if (!TOP_LEVEL_KEYS.has(key)) {
      throw new ConfigError(`Unknown config key \`${at(key)}\`.`)
    }
  }

  if (value.exclude !== undefined && !hasType(value.exclude, "string[]")) {
    throw new ConfigError(`\`${at("exclude")}\` must be ${TYPE_NAMES["string[]"]}.`)
  }

  for (const name of BUILT_IN_CHECKS) {
    if (value[name] !== undefined) {
      validateOptions(at(name), value[name], CHECK_SCHEMAS[name], REQUIRED_OPTIONS[name])
    }
  }

  if (isRecord(value.imports) && (value.imports.entries as string[]).length === 0) {
    throw new ConfigError(`\`${at("imports.entries")}\` must list at least one entry module.`)
  }

  if (value.custom !== undefined) {
    if (!isRecord(value.custom)) {
      throw new ConfigError(`\`${at("custom")}\` must be an object of checks.`)
    }

    for (const [name, check] of Object.entries(value.custom)) {
      if (TOP_LEVEL_KEYS.has(name) || name === "all") {
        throw new ConfigError(`Custom check "${name}" uses a reserved name.`)
      }

      validateOptions(at(`custom.${name}`), check, CUSTOM_SCHEMA, ["pattern", "paths", "message"])
    }
  }

  return value as ChecksConfig
}
