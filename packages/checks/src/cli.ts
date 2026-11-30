import { dirname, resolve } from "node:path"
import { parseArgs } from "node:util"
import { findCheck, getConfiguredChecks } from "./checks.js"
import { CONFIG_FILE, ConfigError, findConfigFile, loadConfig } from "./config.js"
import { formatFinding, pluralize } from "./finding.js"

const HELP = `Usage: underpin-checks <check...|all> [--config <file>]

Runs repository checks configured in ${CONFIG_FILE}, found in the current directory
or the closest parent. "all" runs every check the config turns on.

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

Exit codes: 0 when every check passes, 1 on findings, 2 on a usage or config error.
`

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

  const configPath = values.config ? resolve(values.config) : findConfigFile(process.cwd())

  if (!configPath) {
    console.error(`No ${CONFIG_FILE} found in ${process.cwd()} or its parents.`)
    return 2
  }

  const config = await loadConfig(configPath)
  const configured = getConfiguredChecks(config)

  if (values.list) {
    console.log(configured.join("\n"))
    return 0
  }

  const names = positionals.includes("all") ? configured : positionals
  const context = { root: dirname(configPath), config }
  let failed = false

  for (const name of names) {
    const check = findCheck(name, config)

    if (!check) {
      console.error(`Unknown check "${name}". Run underpin-checks --help for the list.`)
      return 2
    }

    const { findings, summary } = await check.run(context)
    const details = summary ? ` (${summary})` : ""

    if (findings.length === 0) {
      console.log(`${name}: ok${details}`)
      continue
    }

    failed = true

    for (const finding of findings) {
      console.error(formatFinding(finding))
    }

    console.error(`${name}: ${pluralize(findings.length, "finding")}${details}\n`)
  }

  return failed ? 1 : 0
}

/**
 * The bin entry. A config or usage error exits with 2 and prints only its message.
 */
export async function run(): Promise<void> {
  try {
    process.exitCode = await main(process.argv.slice(2))
  } catch (error) {
    // `parseArgs` throws a TypeError with a `code` for an unknown or malformed option.
    const isUsageError = error instanceof TypeError && "code" in error

    if (!(error instanceof ConfigError || isUsageError)) {
      throw error
    }

    console.error(error.message)
    process.exitCode = 2
  }
}
