import type { Finding } from "./finding.js"

export interface GrepSearch {
  root: string
  pattern: string // An extended regular expression.
  paths: string[]
  exclude?: string[]
  allow?: string[]
  ignoreCase?: boolean
  message: string
}

/**
 * Builds the `git grep` arguments for a search. Excluded paths become `:!` pathspecs,
 * and allowed lines are subtracted with `--and --not`.
 */
export function buildGrepArgs(search: GrepSearch): string[] {
  const args = ["grep", "-I", "-n", "-z", "-E"]

  if (search.ignoreCase) {
    args.push("-i")
  }

  args.push("-e", search.pattern)

  if (search.allow && search.allow.length > 0) {
    args.push("--and", "--not", "-e", search.allow.map(pattern => `(${pattern})`).join("|"))
  }

  const exclude = (search.exclude ?? []).map(path => `:!${path}`)

  return [...args, "--", ...search.paths, ...exclude]
}

/**
 * Parses `git grep -n -z` output, where each line reads `path\0line\0text`.
 */
export function parseGrepOutput(output: string, message: string): Finding[] {
  const findings: Finding[] = []

  for (const record of output.split("\n")) {
    const [file, line, ...rest] = record.split("\0")

    if (!file || !line) {
      continue
    }

    findings.push({ file, line: Number(line), message, text: rest.join("\0").trim() })
  }

  return findings
}

/**
 * Searches the tracked files of the repository at `root`. `git grep` exits with 1 when
 * nothing matches and with 2 or more on an error, such as an invalid pattern.
 */
export function grep(search: GrepSearch): Finding[] {
  const result = Bun.spawnSync(["git", ...buildGrepArgs(search)], {
    cwd: search.root,
    stdout: "pipe",
    stderr: "pipe",
  })

  if (result.exitCode === 1) {
    return []
  }

  if (result.exitCode !== 0) {
    throw new Error(`git grep failed: ${result.stderr.toString().trim()}`)
  }

  return parseGrepOutput(result.stdout.toString(), search.message)
}
