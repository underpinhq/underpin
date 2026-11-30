import { readFileSync } from "node:fs"
import { join } from "node:path"
import { ChecksError } from "./errors.js"
import type { Finding } from "./finding.js"

export interface GrepSearch {
  root: string
  pattern: string // An extended regular expression.
  paths: string[]
  exclude?: string[]
  allow?: string[] // Extended regular expressions. A match that one of them overlaps passes.
  matches?: string // The JavaScript pattern of the spans `allow` filters. Defaults to `pattern`.
  ignoreCase?: boolean
  binary?: boolean // Searches binary files too, which `-I` skips.
  message: string
}

// Without `-I`, a match in a binary file prints as this line, with no line number.
const BINARY_MATCH = /^Binary file (.+) matches$/

// The POSIX character classes an extended regular expression may use, as JavaScript ranges.
const POSIX_CLASSES: Record<string, string> = {
  alnum: "A-Za-z0-9",
  alpha: "A-Za-z",
  blank: String.raw` \t`,
  cntrl: String.raw`\x00-\x1f\x7f`,
  digit: "0-9",
  graph: "!-~",
  lower: "a-z",
  print: " -~",
  punct: "!-\\/:-@\\[-`{-~",
  space: String.raw`\s`,
  upper: "A-Z",
  xdigit: "0-9A-Fa-f",
}

// JavaScript regular expressions backtrack, so an `allow` pattern can take seconds on a very
// long line, such as minified code. A longer line keeps its finding without `allow`.
export const MAX_ALLOW_LINE_LENGTH = 4096

/**
 * Translates an extended regular expression, as `git grep -E` reads it, into JavaScript
 * regular expression source. The two syntaxes differ only in the POSIX classes the checks
 * use, such as `[[:alnum:]]`.
 */
export function toJavaScriptPattern(pattern: string): string {
  return pattern.replace(/\[:([a-z]+):\]/g, (match, name: string) => POSIX_CLASSES[name] ?? match)
}

function compile(pattern: string, ignoreCase?: boolean) {
  try {
    return new RegExp(pattern, ignoreCase ? "gi" : "g")
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)

    throw new ChecksError(`Invalid pattern ${pattern}: ${reason}`)
  }
}

function findSpans(text: string, pattern: RegExp) {
  const spans: [number, number][] = []

  for (const match of text.matchAll(pattern)) {
    // A zero-length match covers nothing, and `matchAll` moves past it on its own.
    if (match[0].length > 0) {
      spans.push([match.index, match.index + match[0].length])
    }
  }

  return spans
}

export interface MatchCounts {
  total: number // Every match of the pattern in the line.
  forbidden: number // The matches no allowed span overlaps.
}

/**
 * Counts the matches in a line and how many of them no allowed span overlaps. A line
 * longer than `MAX_ALLOW_LINE_LENGTH` counts as one forbidden match without being searched.
 */
export function countMatches(text: string, matches: RegExp, allow: RegExp[]): MatchCounts {
  if (text.length > MAX_ALLOW_LINE_LENGTH) {
    return { total: 1, forbidden: 1 }
  }

  const spans = findSpans(text, matches)
  const allowed = allow.flatMap(pattern => findSpans(text, pattern))
  const forbidden = spans.filter(
    ([start, end]) => !allowed.some(([from, to]) => from < end && start < to),
  )

  return { total: spans.length, forbidden: forbidden.length }
}

/**
 * Builds the `git grep` arguments for a search. Excluded paths become `:!` pathspecs.
 * `allow` is applied to each match afterwards, so it is not part of the command.
 */
export function buildGrepArgs(search: GrepSearch): string[] {
  const args = ["grep", "-n", "-z", "-E"]

  if (!search.binary) {
    args.push("-I")
  }

  if (search.ignoreCase) {
    args.push("-i")
  }

  args.push("-e", search.pattern)

  const exclude = (search.exclude ?? []).map(path => `:!${path}`)

  return [...args, "--", ...search.paths, ...exclude]
}

/**
 * Parses `git grep -n -z` output, where each line reads `path\0line\0text`.
 */
export function parseGrepOutput(output: string, message: string): Finding[] {
  const findings: Finding[] = []

  for (const record of output.split("\n")) {
    const binary = BINARY_MATCH.exec(record)

    if (binary?.[1]) {
      findings.push({ file: binary[1], message: `${message} (binary file)` })
      continue
    }

    const [file, line, ...rest] = record.split("\0")

    if (!file || !line) {
      continue
    }

    findings.push({ file, line: Number(line), message, text: rest.join("\0").trim() })
  }

  return findings
}

function spawnGit(args: string[], cwd: string) {
  try {
    return Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" })
  } catch {
    throw new ChecksError("Cannot run git: install it and add it to the PATH.")
  }
}

/**
 * Drops the findings whose every match an allowed pattern overlaps. A binary file has no
 * line in its finding, so its content is read and checked line by line. A finding where
 * the JavaScript pattern finds nothing stays, since `git grep` matched it.
 */
function filterAllowed(findings: Finding[], search: GrepSearch): Finding[] {
  if (!search.allow || search.allow.length === 0) {
    return findings
  }

  const matches = compile(search.matches ?? toJavaScriptPattern(search.pattern), search.ignoreCase)
  const allow = search.allow.map(pattern =>
    compile(toJavaScriptPattern(pattern), search.ignoreCase),
  )

  return findings.filter(finding => {
    if (finding.text !== undefined) {
      const { total, forbidden } = countMatches(finding.text, matches, allow)

      return total === 0 || forbidden > 0
    }

    const content = readFileSync(join(search.root, finding.file), "latin1")
    const counts = content.split("\n").map(line => countMatches(line, matches, allow))

    return counts.every(({ total }) => total === 0) || counts.some(({ forbidden }) => forbidden > 0)
  })
}

/**
 * Searches the tracked files of the repository at `root`. `git grep` exits with 1 when
 * nothing matches and with 2 or more on an error, such as an invalid pattern.
 */
export function grep(search: GrepSearch): Finding[] {
  const result = spawnGit(buildGrepArgs(search), search.root)

  if (result.exitCode === 1) {
    return []
  }

  if (result.exitCode !== 0) {
    throw new ChecksError(`git grep failed: ${result.stderr.toString().trim()}`)
  }

  return filterAllowed(parseGrepOutput(result.stdout.toString(), search.message), search)
}
