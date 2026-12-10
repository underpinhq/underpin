import { dirname, join, relative } from "node:path"
import { formatCount } from "@underpin/utils"
import ts from "underpin-checks-typescript"
import type { CheckResult } from "./checks.js"
import type { NamesCheckOptions } from "./config.js"
import type { Finding } from "./finding.js"

/**
 * Checks the naming rule for lookups against each function's real return type: a `get*`
 * function always returns a value, and a `find*` function may return `undefined` or `null`.
 * It reads every named function declaration and every function assigned to a variable.
 *
 * TypeScript 7 has no JavaScript API and an oxlint plugin cannot read types, so the check
 * runs on the TypeScript 5 compiler API, installed under its own name.
 */

const DEFAULT_PROJECTS = [
  "apps/*/tsconfig.json",
  "packages/*/tsconfig.json",
  "scripts/tsconfig.json",
]

const TEST_FILES = ["**/*.test.ts", "**/*.test.tsx"]

const LOOKUP = /^(get|find)[A-Z]/

// A compound verb (`findOrCreateUser`) names a different action than the lookup.
const COMPOUND = /^(get|find)Or[A-Z]/

const NOTHING = ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void

interface Lookup {
  name: string
  declaration: ts.SignatureDeclaration
}

function findLookup(node: ts.Node): Lookup | undefined {
  if (ts.isFunctionDeclaration(node) && node.name && node.body) {
    return { name: node.name.text, declaration: node }
  }

  if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name) || !node.initializer) {
    return
  }

  const { initializer } = node

  if (!ts.isArrowFunction(initializer) && !ts.isFunctionExpression(initializer)) {
    return
  }

  return { name: node.name.text, declaration: initializer }
}

/**
 * Returns whether the function may return `undefined`, `null` or nothing, or undefined when
 * its return type is `any` or `unknown` and cannot tell.
 */
function mayReturnNothing(checker: ts.TypeChecker, declaration: ts.SignatureDeclaration) {
  const signature = checker.getSignatureFromDeclaration(declaration)

  if (!signature) {
    return
  }

  const returned = checker.getReturnTypeOfSignature(signature)
  // The resolved value of a promise, Prisma's own promise and query builders included.
  const type = checker.getAwaitedType(returned) ?? returned

  if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) {
    return
  }

  const parts = type.isUnion() ? type.types : [type]

  return parts.some(part => part.flags & NOTHING)
}

/**
 * Shares parsed files between the projects. Most projects in a monorepo read the same
 * declaration files and workspace sources, and each used to parse and bind its own copy:
 * on Highseat, 19,000 parses for 14,600 distinct files. A file is shared only between
 * projects whose options parse and bind it the same way, by the key the TypeScript language
 * service uses to share files between the projects open in an editor.
 */
function createSourceCache() {
  const registry = ts.createDocumentRegistry()
  const sources = new Map<string, ts.SourceFile | undefined>()

  function createHost(options: ts.CompilerOptions) {
    const host = ts.createCompilerHost(options, true)
    const settings = registry.getKeyForCompilationSettings(options)
    const getSourceFile = host.getSourceFile.bind(host)

    // Skips the JSDoc that cannot change a type, as `tsc` does.
    host.jsDocParsingMode = ts.JSDocParsingMode.ParseForTypeErrors
    host.getSourceFile = (fileName, version, onError, shouldCreate) => {
      const { languageVersion, impliedNodeFormat } =
        typeof version === "object"
          ? version
          : { languageVersion: version, impliedNodeFormat: undefined }
      const key = `${settings}|${languageVersion}|${impliedNodeFormat}|${fileName}`

      if (!shouldCreate && sources.has(key)) {
        return sources.get(key)
      }

      const source = getSourceFile(fileName, version, onError, shouldCreate)
      sources.set(key, source)

      return source
    }

    return host
  }

  return { createHost }
}

/**
 * Reads every project the globs match and reports each misnamed lookup. A file shared by
 * several projects is checked once, with the first project that includes it.
 */
export function checkNames(root: string, options: NamesCheckOptions): CheckResult {
  const skipped = [...TEST_FILES, ...(options.exclude ?? [])].map(glob => new Bun.Glob(glob))
  const allowed = new Set(options.allow ?? [])
  const projects = (options.projects ?? DEFAULT_PROJECTS).flatMap(pattern => [
    ...new Bun.Glob(pattern).scanSync({ cwd: root }),
  ])
  const seen = new Set<string>()
  const findings: Finding[] = []
  const cache = createSourceCache()

  for (const project of projects) {
    const configPath = join(root, project)
    const config = ts.readConfigFile(configPath, path => ts.sys.readFile(path))
    const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, dirname(configPath))
    const options = { ...parsed.options, noEmit: true }
    const program = ts.createProgram(parsed.fileNames, options, cache.createHost(options))
    const checker = program.getTypeChecker()

    for (const source of program.getSourceFiles()) {
      const file = relative(root, source.fileName)

      if (file.startsWith("..") || file.includes("node_modules") || source.isDeclarationFile) {
        continue
      }

      if (seen.has(file) || skipped.some(glob => glob.match(file))) {
        continue
      }

      seen.add(file)

      function visit(node: ts.Node) {
        const lookup = findLookup(node)

        if (lookup && LOOKUP.test(lookup.name) && !COMPOUND.test(lookup.name)) {
          const nothing = mayReturnNothing(checker, lookup.declaration)
          const isGet = lookup.name.startsWith("get")

          if (
            nothing !== undefined &&
            nothing === isGet &&
            !allowed.has(`${file}:${lookup.name}`)
          ) {
            const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1
            const message = isGet
              ? `${lookup.name} may return undefined or null: name it find*`
              : `${lookup.name} always returns a value: name it get*`

            findings.push({ file, line, message })
          }
        }

        ts.forEachChild(node, visit)
      }

      visit(source)
    }
  }

  return { findings, summary: `${formatCount(seen.size, "file")} checked` }
}
