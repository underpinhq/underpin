import type { ChecksConfig, CommentsCheckOptions, GrepCheckOptions } from "./config.js"
import { ConfigError } from "./errors.js"
import type { Finding } from "./finding.js"
import type { GrepSearch } from "./grep.js"
import { grep, toJavaScriptPattern } from "./grep.js"

export interface CheckContext {
  root: string // The directory of the config file. Every path is relative to it.
  config: ChecksConfig
}

export interface CheckResult {
  findings: Finding[]
  summary?: string // What the check covered, such as the number of files it read.
}

export interface Check {
  run(context: CheckContext): Promise<CheckResult>
}

export const BUILT_IN_CHECKS = [
  "comments",
  "intl",
  "colors",
  "hosts",
  "radius",
  "names",
  "imports",
] as const

export type BuiltInCheckName = (typeof BUILT_IN_CHECKS)[number]

interface GrepPreset {
  pattern: string
  ignoreCase?: boolean
  paths: string[]
  message: string
}

const SOURCE_FILES = ["*.ts", "*.tsx"]

const COMMENT_FILES = [
  "*.ts",
  "*.tsx",
  "*.prisma",
  "*.sql",
  "*.css",
  "*.sh",
  "*.yml",
  "*Dockerfile",
  ".env.example",
]

const DEFAULT_MARKERS = ["ponytail:"]

// A comment starts with `//`, `/*`, a `*` continuation line, a `#` line or `--`.
const COMMENT_START = String.raw`(//|/\*|^[[:space:]]*\*|^[[:space:]]*#|--)`

const GREP_PRESETS: Record<"intl" | "colors" | "hosts" | "radius", GrepPreset> = {
  intl: {
    pattern: String.raw`toLocale(Date|Time)?String\(|Intl\.[A-Z][A-Za-z]+\(`,
    paths: SOURCE_FILES,
    message: "format numbers and dates through the shared formatting module",
  },
  colors: {
    pattern: String.raw`#([0-9a-f]{3}|[0-9a-f]{6})([^0-9a-z]|$)|(^|[^a-z])(oklch|rgba?|hsla?)\(`,
    ignoreCase: true,
    paths: SOURCE_FILES,
    message: "colour literal: use a design token",
  },
  hosts: {
    // The match runs to the end of the URL, so an `allow` pattern for a host overlaps it.
    pattern: "https?://[[:alnum:]][^[:space:]\"'`<>()]*",
    paths: SOURCE_FILES,
    message: "absolute URL: load nothing from a third-party host",
  },
  radius: {
    pattern: String.raw`rounded(-[a-z]+)*-(\[[^c]|\()|border-radius|borderRadius`,
    paths: SOURCE_FILES,
    message: "arbitrary radius: use the radius scale",
  },
}

/**
 * Escapes a literal string for an extended regular expression.
 */
function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)
}

/**
 * Builds the alternatives a comment must not hold: an issue ID, a pull request number or
 * an agent marker.
 */
function buildCommentAlternatives(options: CommentsCheckOptions) {
  const alternatives: string[] = []
  const prefixes = options.prefixes ?? []
  const markers = options.markers ?? DEFAULT_MARKERS

  if (prefixes.length > 0) {
    alternatives.push(`([^[:alnum:]_]|^)(${prefixes.map(escapeRegExp).join("|")})-[0-9]+`)
  }

  alternatives.push("([^[:alnum:]_]|^)issue #[0-9]+", String.raw`\(#[0-9]+\)`)
  alternatives.push(...markers.map(escapeRegExp))

  return alternatives.join("|")
}

/**
 * Builds the `git grep` pattern for an issue ID, a pull request number or an agent marker
 * inside a comment.
 */
export function buildCommentsPattern(options: CommentsCheckOptions): string {
  return `${COMMENT_START}.*(${buildCommentAlternatives(options)})`
}

/**
 * Builds the JavaScript pattern of each issue ID, pull request number or agent marker in
 * a comment, without the comment start, so `allow` applies to each one.
 */
function buildCommentsMatches(options: CommentsCheckOptions): string {
  const start = toJavaScriptPattern(COMMENT_START)

  return `(?<=${start}.*)(?:${toJavaScriptPattern(buildCommentAlternatives(options))})`
}

function grepCheck(search: GrepSearch): CheckResult {
  return { findings: grep(search) }
}

function mergeExclude(context: CheckContext, options: GrepCheckOptions) {
  return [...(context.config.exclude ?? []), ...(options.exclude ?? [])]
}

function presetCheck(name: keyof typeof GREP_PRESETS): Check {
  const preset = GREP_PRESETS[name]

  return {
    async run(context) {
      const options = context.config[name] ?? {}

      return grepCheck({
        root: context.root,
        pattern: preset.pattern,
        ignoreCase: preset.ignoreCase,
        binary: options.binary,
        paths: options.paths ?? preset.paths,
        exclude: mergeExclude(context, options),
        allow: options.allow,
        message: options.message ?? preset.message,
      })
    },
  }
}

const checks: Record<BuiltInCheckName, Check> = {
  comments: {
    async run(context) {
      const options = context.config.comments ?? {}

      return grepCheck({
        root: context.root,
        pattern: buildCommentsPattern(options),
        matches: buildCommentsMatches(options),
        binary: options.binary,
        paths: options.paths ?? COMMENT_FILES,
        exclude: mergeExclude(context, options),
        allow: options.allow,
        message: options.message ?? "issue ID, pull request number or agent marker in a comment",
      })
    },
  },
  intl: presetCheck("intl"),
  colors: presetCheck("colors"),
  hosts: presetCheck("hosts"),
  radius: presetCheck("radius"),
  names: {
    async run(context) {
      // The TypeScript compiler loads only when this check runs.
      const { checkNames } = await import("./names.js")

      return checkNames(context.root, context.config.names ?? {})
    },
  },
  imports: {
    async run(context) {
      // Without entry modules the check would pass while checking nothing.
      if (!context.config.imports) {
        throw new ConfigError("The imports check needs `imports.entries` in the config.")
      }

      const { checkImports } = await import("./imports.js")

      return checkImports(context.root, context.config.imports)
    },
  },
}

/**
 * Returns the check with this name: a built-in one, or one from the config's `custom` map.
 */
export function findCheck(name: string, config: ChecksConfig): Check | undefined {
  if (Object.hasOwn(checks, name)) {
    return checks[name as BuiltInCheckName]
  }

  const custom = config.custom?.[name]

  if (!custom) {
    return
  }

  return {
    async run(context) {
      return grepCheck({
        root: context.root,
        pattern: custom.pattern,
        ignoreCase: custom.ignoreCase,
        binary: custom.binary,
        paths: custom.paths,
        exclude: mergeExclude(context, custom),
        allow: custom.allow,
        message: custom.message,
      })
    },
  }
}

/**
 * Lists the checks the config turns on, built-in ones first, in a stable order.
 */
export function getConfiguredChecks(config: ChecksConfig): string[] {
  const builtIn = BUILT_IN_CHECKS.filter(name => config[name] !== undefined)

  return [...builtIn, ...Object.keys(config.custom ?? {})]
}
