import { dirname, join, relative } from "node:path"
import { formatCount } from "@underpin/utils"
import ts from "underpin-checks-typescript"
import type { CheckResult } from "./checks.js"
import type { NamesCheckOptions } from "./config.js"
import type { Finding } from "./finding.js"

const DEFAULT_PROJECTS = [
  "apps/*/tsconfig.json",
  "packages/*/tsconfig.json",
  "scripts/tsconfig.json",
]

const TEST_FILES = ["**/*.test.ts", "**/*.test.tsx"]

const LOOKUP = /^(get|find)[A-Z]/

// Compound verbs such as `findOrCreateUser` can guarantee a result.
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

// Return `undefined` when the type gives us too little information to flag the name.
function mayReturnNothing(checker: ts.TypeChecker, declaration: ts.SignatureDeclaration) {
  const signature = checker.getSignatureFromDeclaration(declaration)

  if (!signature) {
    return
  }

  const returned = checker.getReturnTypeOfSignature(signature)
  // Include thenables such as Prisma query builders.
  const type = checker.getAwaitedType(returned) ?? returned

  if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) {
    return
  }

  const parts = type.isUnion() ? type.types : [type]

  return parts.some(part => part.flags & NOTHING)
}

// Projects can share a parsed file only when TypeScript parses and binds it the same way.
function createSourceCache() {
  const registry = ts.createDocumentRegistry()
  const sources = new Map<string, ts.SourceFile | undefined>()

  function createHost(options: ts.CompilerOptions) {
    const host = ts.createCompilerHost(options, true)
    const settings = registry.getKeyForCompilationSettings(options)
    const getSourceFile = host.getSourceFile.bind(host)

    // Match `tsc` and skip JSDoc that cannot affect types.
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

// The first project to include a file determines its lookup types.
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
