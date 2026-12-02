import { basename, dirname } from "node:path"
import { parseArgs } from "node:util"
import { formatCount } from "@underpin/utils"
import type { Check, CheckContext } from "./checks.js"
import { findCheck, getConfiguredChecks } from "./checks.js"
import { CONFIG_FILE, findConfig, loadConfig } from "./config.js"
import { ChecksError } from "./errors.js"
import { formatFinding } from "./finding.js"

const HELP = `Usage: underpin-checks <check...|all> [--config <file>]

Runs the repository checks configured in the "checks" key of ${CONFIG_FILE}, found
in the current directory or the closest parent. "all" runs every check the config
turns on.

Built-in checks:
  comments   Issue IDs, pull request numbers and agent markers in comments
  intl       Intl formatters and toLocale*String calls outside the formatting modules
  colors     Colour literals outside the design tokens
  hosts      Absolute URLs in code that must load nothing from a third-party host
  radius     Arbitrary Tailwind radii and border-radius declarations
  names      get* functions that may return nothing, find* functions that always return
  imports    Runtime imports reachable from the entry modules that do not resolve

Custom checks from the config's "custom" map run by their name.

Options:
  -c, --config <file>  Config file to use instead of searching for ${CONFIG_FILE}
  -l, --list           List the checks the config turns on
  -h, --help           Show this help

Exit codes: 0 when every check passes, 1 on findings, 2 on any other error, such as
an unknown check, a config error or a failed git command.
`

/**
 * Runs one check, naming it in a failure that is not a finding.
 */
async function runCheck(name: string, check: Check, context: CheckContext) {
  try {
    return await check.run(context)
  } catch (error) {
    if (error instanceof ChecksError) {
      throw new ChecksError(`${name}: ${error.message}`)
    }

    throw error
  }
}

/**
 * Runs the CLI and returns its exit code.
 */
export async function main(args: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      config: { type: "string", short: "c" },
      list: { type: "boolean", short: "l" },
      help: { type: "boolean", short: "h" },
    },
  })

  if (values.help || (positionals.length === 0 && !values.list)) {
    console.log(HELP)
    return values.help ? 0 : 2
  }

  const loaded = values.config ? await loadConfig(values.config) : await findConfig(process.cwd())

  if (!loaded) {
    console.error(
      `No ${CONFIG_FILE} with a \`checks\` key found in ${process.cwd()} or its parents.`,
    )
    return 2
  }

  if (loaded.legacy) {
    console.error(
      `${basename(loaded.path)} holds the checks at its top level, which is deprecated: move them into the \`checks\` key of ${CONFIG_FILE}. A later release stops reading this shape.`,
    )
  }

  const { config } = loaded
  const configured = getConfiguredChecks(config)

  if (values.list) {
    console.log(configured.join("\n"))
    return 0
  }

  if (positionals.includes("all") && configured.length === 0) {
    console.error(`${loaded.path} turns on no checks, so "all" has nothing to run.`)
    return 2
  }

  // "all" expands in place, and a check named twice runs once.
  const names = [...new Set(positionals.flatMap(name => (name === "all" ? configured : [name])))]
  const selected = names.flatMap(name => {
    const check = findCheck(name, config)

    return check ? [{ name, check }] : []
  })
  const unknown = names.filter(name => !selected.some(item => item.name === name))

  if (unknown.length > 0) {
    console.error(`Unknown check: ${unknown.join(", ")}. Run underpin-checks --help for the list.`)
    return 2
  }

  const context = { root: dirname(loaded.path), config }
  let failed = false

  for (const { name, check } of selected) {
    const { findings, summary } = await runCheck(name, check, context)
    const details = summary ? ` (${summary})` : ""

    if (findings.length === 0) {
      console.log(`${name}: ok${details}`)
      continue
    }

    failed = true

    for (const finding of findings) {
      console.error(formatFinding(finding))
    }

    console.error(`${name}: ${formatCount(findings.length, "finding")}${details}\n`)
  }

  return failed ? 1 : 0
}

/**
 * The bin entry. Every failure that is not a finding exits with 2, so CI tells a broken
 * setup apart from code that fails a check. A known error prints only its message.
 */
export async function run(): Promise<void> {
  try {
    process.exitCode = await main(process.argv.slice(2))
  } catch (error) {
    // `parseArgs` throws a TypeError with a `code` for an unknown or malformed option.
    const isUsageError = error instanceof TypeError && "code" in error

    console.error(error instanceof ChecksError || isUsageError ? error.message : error)
    process.exitCode = 2
  }
}
