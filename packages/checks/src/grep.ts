import { readFileSync } from "node:fs"
import { join } from "node:path"
import { ChecksError } from "./errors.js"
import type { Finding } from "./finding.js"

export interface GrepSearch {
  root: string
  pattern: string // Extended regular expression for `git grep -E`.
  paths: string[]
  exclude?: string[]
  allow?: string[]
  matches?: string // Override the pattern when `git grep` groups several matches.
  ignoreCase?: boolean
  binary?: boolean
  message: string
}

const BINARY_MATCH = /^Binary file (.+) matches$/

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

// Keep findings on longer lines because regex backtracking can take seconds.
export const MAX_ALLOW_LINE_LENGTH = 4096

// Presets must work in both engines. Only POSIX character classes need translation.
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
    if (match[0].length > 0) {
      spans.push([match.index, match.index + match[0].length])
    }
  }

  return spans
}

export interface MatchCounts {
  total: number
  forbidden: number
}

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

// `git grep -n -z` separates the path, line number and text with NUL bytes.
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

function filterAllowed(findings: Finding[], search: GrepSearch): Finding[] {
  if (!search.allow || search.allow.length === 0) {
    return findings
  }

  const matches = compile(search.matches ?? toJavaScriptPattern(search.pattern), search.ignoreCase)
  const allow = search.allow.map(pattern =>
    compile(toJavaScriptPattern(pattern), search.ignoreCase),
  )

  // Trust Git if JavaScript cannot reproduce a match.
  return findings.filter(finding => {
    if (finding.text !== undefined) {
      const { total, forbidden } = countMatches(finding.text, matches, allow)

      return total === 0 || forbidden > 0
    }

    // Git reports only the path for binary files, so recheck every line.
    const content = readFileSync(join(search.root, finding.file), "latin1")
    const counts = content.split("\n").map(line => countMatches(line, matches, allow))

    return counts.every(({ total }) => total === 0) || counts.some(({ forbidden }) => forbidden > 0)
  })
}

export function grep(search: GrepSearch): Finding[] {
  const result = spawnGit(buildGrepArgs(search), search.root)

  // `git grep` exits with 1 when nothing matches.
  if (result.exitCode === 1) {
    return []
  }

  if (result.exitCode !== 0) {
    throw new ChecksError(`git grep failed: ${result.stderr.toString().trim()}`)
  }

  return filterAllowed(parseGrepOutput(result.stdout.toString(), search.message), search)
}
