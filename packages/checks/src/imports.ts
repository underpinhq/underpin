import { realpathSync } from "node:fs"
import { isBuiltin } from "node:module"
import { dirname, join, relative } from "node:path"
import { formatCount } from "@underpin/utils"
import type { CheckResult } from "./checks.js"
import type { ImportsCheckOptions } from "./config.js"
import { ConfigError } from "./errors.js"
import type { Finding } from "./finding.js"

/**
 * Resolves every runtime import reachable from the entry modules, without running any of
 * them. A workspace that imports a package it does not declare resolves under a hoisted
 * install but fails under an isolated one, and in production that is a crash at boot.
 *
 * `import type` is skipped, but the scan keeps a plain import whose names are only used as
 * types, which Bun's runtime drops. An undeclared package used that way still fails the
 * check: declare it or switch to `import type`.
 */

const SOURCE = /\.[cm]?[jt]sx?$/

/**
 * Returns the 1-based line of the first quoted occurrence of the specifier, or 1.
 */
function findImportLine(source: string, specifier: string) {
  const positions = [`"${specifier}"`, `'${specifier}'`, `\`${specifier}\``]
    .map(quoted => source.indexOf(quoted))
    .filter(position => position >= 0)

  if (positions.length === 0) {
    return 1
  }

  return source.slice(0, Math.min(...positions)).split("\n").length
}

function resolveEntry(root: string, entry: string) {
  try {
    return realpathSync(join(root, entry))
  } catch {
    throw new ConfigError(`The entry module ${entry} does not exist.`)
  }
}

export async function checkImports(
  root: string,
  options: ImportsCheckOptions,
): Promise<CheckResult> {
  const transpiler = new Bun.Transpiler({ loader: "tsx" })
  const realRoot = realpathSync(root)
  const queue = options.entries.map(entry => resolveEntry(realRoot, entry))
  const seen = new Set<string>()
  const findings: Finding[] = []

  for (let file = queue.pop(); file; file = queue.pop()) {
    if (seen.has(file)) {
      continue
    }

    seen.add(file)

    const source = await Bun.file(file).text()

    for (const { path } of transpiler.scanImports(source)) {
      if (isBuiltin(path) || path.startsWith("bun:") || path === "bun") {
        continue
      }

      let resolved: string

      try {
        resolved = realpathSync(Bun.resolveSync(path, dirname(file)))
      } catch {
        findings.push({
          file: relative(realRoot, file),
          line: findImportLine(source, path),
          message: `cannot resolve "${path}"`,
        })
        continue
      }

      // Follow the repository's own source, workspace packages included, but not into
      // installed packages: their own imports are their own manifest's business.
      if (
        resolved.startsWith(realRoot) &&
        !resolved.includes("/node_modules/") &&
        SOURCE.test(resolved)
      ) {
        queue.push(resolved)
      }
    }
  }

  return { findings, summary: `${formatCount(seen.size, "module")} resolved` }
}
