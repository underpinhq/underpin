import { realpathSync } from "node:fs"
import { isBuiltin } from "node:module"
import { dirname, join, relative } from "node:path"
import { formatCount } from "@underpin/utils"
import type { CheckResult } from "./checks.js"
import type { ImportsCheckOptions } from "./config.js"
import { ConfigError } from "./errors.js"
import type { Finding } from "./finding.js"

const SOURCE = /\.[cm]?[jt]sx?$/

// Bun gives no line number. Use the first quoted occurrence as an estimate.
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

// Resolve imports without running modules. Hoisting can hide missing dependencies.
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

    // The scan skips `import type` but keeps plain imports used only as types.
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

      // Real paths let us follow workspace links and skip third-party dependencies.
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
