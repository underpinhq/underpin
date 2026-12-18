import assert from "node:assert/strict"
import {
  type AnyRouter,
  type TraverseContractProcedureCallbackOptions,
  traverseContractProcedures,
} from "@orpc/server"

export interface RouterNamingOptions {
  /** Verbs this product adds to the shared list, each with the reason the shared verbs don't fit. */
  verbs?: Record<string, string>
  /** Qualifiers this product keeps, such as `Public`. `Own`, `Editable`, `Related` and `Featured` are shared. */
  qualifiers?: readonly string[]
  /** Routers named in the singular, because each caller has one: `account`, `billing`, `instance`. */
  singletons?: readonly string[]
  /** Router paths, such as `oauth.decide`, that keep their names, each with the reason. */
  exceptions?: Record<string, string>
  /** Print every finding and return them without failing. */
  report?: boolean
}

export interface NamingFinding {
  /** The router path, such as `links.remove`. */
  path: string
  /** The fix, with the expected name. */
  fix: string
  /** The rule the name breaks. */
  rule: string
}

type Procedure = TraverseContractProcedureCallbackOptions["contract"]

interface Mount {
  root: string
  path: readonly string[]
  procedure: Procedure
}

const SHARED_VERBS = new Set([
  "list",
  "get",
  "create",
  "update",
  "delete",
  "verify",
  "send",
  "schedule",
  "cancel",
  "pause",
  "resume",
  "approve",
  "reject",
  "accept",
  "subscribe",
  "unsubscribe",
  "import",
  "export",
  "preview",
  "search",
  "upsert",
  "duplicate",
  "reorder",
  "archive",
  "unarchive",
  "restore",
  "retry",
  "rotate",
  "move",
  "leave",
  "submit",
  "resolve",
])

const REPLACED_VERBS: Record<string, string[]> = {
  remove: ["delete"],
  revoke: ["delete"],
  disconnect: ["delete"],
  set: ["update"],
  change: ["update"],
  edit: ["update"],
  save: ["update"],
  add: ["create"],
  fetch: ["get", "list"],
  find: ["get", "list"],
  all: ["list"],
}

const SHARED_QUALIFIERS = ["Own", "Editable", "Related", "Featured"]

/** Report operations are `get<Report>Stats`, so the report name sits before the noun. */
const REPORTS_ROUTER = "stats"

const HTTP_METHODS: Record<string, string[]> = {
  list: ["GET"],
  get: ["GET"],
  create: ["POST"],
  update: ["PATCH"],
  delete: ["DELETE"],
  upsert: ["PUT"],
  search: ["GET", "POST"],
}

/** Splits camelCase and keeps an acronym together: `getDNSRecords` gives `get`, `DNS`, `Records`. */
function splitWords(name: string) {
  return name.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z0-9]+/g) ?? []
}

function toPascal(word: string) {
  return `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`
}

function toCamel(words: string[]) {
  const [first = "", ...rest] = words
  return `${first.toLowerCase()}${rest.map(toPascal).join("")}`
}

function toSnake(name: string) {
  return splitWords(name)
    .map(word => word.toLowerCase())
    .join("_")
}

function toKebab(name: string) {
  return splitWords(name)
    .map(word => word.toLowerCase())
    .join("-")
}

function toNounWords(noun: string) {
  return splitWords(noun).map(toPascal)
}

function isPlural(word: string) {
  return /[^siu]s$/.test(word)
}

function toPlural(word: string) {
  if (/[^aeiou]y$/.test(word)) {
    return `${word.slice(0, -1)}ies`
  }
  return /(s|sh|ch|x|z)$/.test(word) ? `${word}es` : `${word}s`
}

function toSingular(word: string) {
  if (word.endsWith("ies")) {
    return `${word.slice(0, -3)}y`
  }
  if (/(ss|sh|ch|x|z)es$/.test(word)) {
    return word.slice(0, -2)
  }
  return isPlural(word) ? word.slice(0, -1) : word
}

/** Every singular a plural router name could come from, so `aliases` finds `Alias` and `Aliase`. */
function toSingulars(word: string) {
  if (!isPlural(word)) {
    return []
  }
  return [...new Set([toSingular(word), word.slice(0, -1), word.slice(0, -2)])]
}

function isParam(segment: string) {
  return segment.startsWith("{")
}

function findSequence(words: string[], sequence: string[], from: number) {
  for (let index = from; index + sequence.length <= words.length; index++) {
    if (sequence.every((word, offset) => words[index + offset] === word)) {
      return index
    }
  }
  return -1
}

function formatFinding({ path, fix, rule }: NamingFinding) {
  return `${path}: ${fix} (${rule})`
}

/** Collects every procedure, and the paths of lazy routers, which load only when called. */
function collectMounts(roots: Record<string, AnyRouter>) {
  const mounts: Mount[] = []
  const lazyPaths: string[] = []
  for (const [root, router] of Object.entries(roots)) {
    const lazy = traverseContractProcedures({ router, path: [] }, ({ contract, path }) => {
      mounts.push({ root, path, procedure: contract })
    })
    lazyPaths.push(...lazy.map(({ path }) => path.join(".") || root))
  }
  return { mounts, lazyPaths }
}

/** The name with a replaced verb swapped, one per replacement, and the rule that replaces it. */
function replaceVerb(name: string) {
  const words = splitWords(name)
  const [verb = "", next] = words
  if (verb === "get" && next === "All") {
    return { names: [toCamel(["list", ...words.slice(2)])], rule: "getAll is replaced by list" }
  }
  if (verb === "by" && next === "Id") {
    return { names: [toCamel(["get", ...words.slice(2)])], rule: "byId is replaced by get" }
  }
  const byId = findSequence(words, ["By", "Id"], 1)
  if (byId > 0) {
    const names = [toCamel([...words.slice(0, byId), ...words.slice(byId + 2)])]
    return { names, rule: `${verb}ById is replaced by ${verb}, which looks up by id` }
  }
  const replacements = REPLACED_VERBS[verb]
  if (!replacements) {
    return
  }
  const names = replacements.map(replacement => toCamel([replacement, ...words.slice(1)]))
  return { names, rule: `${verb} is replaced by ${replacements.join(" or ")}` }
}

/** The operationId a key would have, for a fix that renames the operationId to match its router. */
function suggestOperationId(
  resource: string,
  leaf: string,
  qualifiers: Set<string>,
  singleton: boolean,
) {
  if (resource === REPORTS_ROUTER) {
    return toCamel([...splitWords(leaf), ...toNounWords(resource)])
  }
  const [verb = "", ...rest] = splitWords(leaf)
  const noun = toNounWords(verb === "list" || singleton ? resource : toSingular(resource))
  const qualifier = rest[0] && qualifiers.has(rest[0]) ? [rest[0]] : []
  return toCamel([verb, ...qualifier, ...noun, ...rest.slice(qualifier.length)])
}

/**
 * Checks oRPC root routers against the API naming convention in this package's README and fails
 * with one line per finding. Pass every root that mounts procedures, keyed by the name to print.
 */
export function expectRouterNaming(
  roots: Record<string, AnyRouter>,
  options: RouterNamingOptions = {},
): NamingFinding[] {
  const verbs = new Set([...SHARED_VERBS, ...Object.keys(options.verbs ?? {})])
  const qualifiers = new Set([...SHARED_QUALIFIERS, ...(options.qualifiers ?? [])])
  const singletons = new Set(options.singletons)
  const findings: NamingFinding[] = []
  const { mounts, lazyPaths } = collectMounts(roots)

  function add(path: string, fix: string, rule: string) {
    findings.push({ path, fix, rule })
  }

  function checkName(key: string, namespace: string[], leaf: string, operationId?: string) {
    const resource = namespace.at(-1) ?? ""
    const singleton = singletons.has(resource)
    const segments = [...namespace, leaf]
    if ([...segments, operationId ?? ""].some(name => /[A-Z]{2}/.test(name))) {
      const fixed = segments.map(name => toCamel(splitWords(name))).join(".")
      const fixedId = operationId && toCamel(splitWords(operationId))
      const idFix = fixedId && fixedId !== operationId ? ` and the operationId to ${fixedId}` : ""
      const keyFix =
        fixed === key ? `rename the operationId to ${fixedId}` : `rename to ${fixed}${idFix}`
      add(key, keyFix, "acronyms are written as words")
      return
    }

    const leafReplaced = replaceVerb(leaf)
    const idReplaced = operationId ? replaceVerb(operationId) : undefined
    const replaced = leafReplaced ?? idReplaced
    if (replaced) {
      const fixes = []
      if (leafReplaced) {
        fixes.push(
          `rename to ${leafReplaced.names.map(name => [...namespace, name].join(".")).join(" or ")}`,
        )
      }
      if (idReplaced) {
        fixes.push(
          `${leafReplaced ? "and" : "rename"} the operationId to ${idReplaced.names.join(" or ")}`,
        )
      }
      add(key, fixes.join(" "), replaced.rule)
      return
    }

    const verb = splitWords(operationId ?? leaf)[0] ?? ""
    if (!verbs.has(verb)) {
      add(
        key,
        `start the name with a listed verb, or add ${verb} to verbs with a reason`,
        `${verb} is not a listed verb`,
      )
      return
    }

    if (!operationId) {
      return
    }

    const words = splitWords(operationId)
    const nouns = singleton ? [resource] : [resource, ...toSingulars(resource)]
    const match = nouns
      .map(noun => ({ noun, words: toNounWords(noun) }))
      .map(candidate => ({ ...candidate, index: findSequence(words, candidate.words, 1) }))
      .find(candidate => candidate.index > 0)
    if (!match) {
      const expected = suggestOperationId(resource, leaf, qualifiers, singleton)
      add(
        key,
        `rename the operationId to ${expected}, or move the procedure to the router its noun names`,
        "the operationId names the router's resource",
      )
      return
    }

    const before = words.slice(1, match.index)
    const after = words.slice(match.index + match.words.length)
    if (resource !== REPORTS_ROUTER && before.length > 0) {
      const qualifier = before.map(toPascal).join("")
      if (!qualifiers.has(qualifier)) {
        add(
          key,
          `use a listed qualifier, or add ${qualifier} to qualifiers`,
          `${qualifier} is not a listed qualifier`,
        )
        return
      }
    }

    if (verb === "list" && !singleton && match.noun !== resource) {
      const expected = toCamel([...words.slice(0, match.index), ...toNounWords(resource), ...after])
      add(key, `rename the operationId to ${expected}`, "list takes a plural noun")
      return
    }

    const expectedLeaf = toCamel([...words.slice(0, match.index), ...after])
    if (expectedLeaf !== leaf) {
      add(
        key,
        `rename to ${[...namespace, expectedLeaf].join(".")}`,
        `the key is the operationId ${operationId} with its noun moved to the router`,
      )
    }
  }

  function checkPath(key: string, resource: string, verb: string, method: string, path: string) {
    const segments = path.split("/").filter(Boolean)
    const statics = segments.filter(segment => !isParam(segment))

    for (const segment of statics) {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(segment)) {
        add(key, `rename /${segment} to /${toKebab(segment)}`, "path segments are kebab-case")
      }
    }

    for (const [index, segment] of segments.entries()) {
      const previous = segments[index - 1]
      if (!isParam(segment) || !previous || isParam(previous)) {
        continue
      }
      const name = segment.slice(1, -1)
      const singular = toCamel(splitWords(toSingular(previous)))
      const isUpsertKey = method === "PUT" && index === segments.length - 1 && name !== "id"
      if (name !== `${singular}Id` && name !== singular && !isUpsertKey) {
        add(
          key,
          `rename {${name}} to {${singular}Id}, or {${singular}} if it also takes a natural key`,
          "ids are named after their resource",
        )
      }
    }

    if (!statics.map(toKebab).includes(toKebab(resource))) {
      add(
        key,
        `put the path under /${toKebab(resource)}, or move the procedure to the router its path names`,
        "the path names the router's resource",
      )
    }

    if (!verbs.has(verb)) {
      return
    }

    const methods = HTTP_METHODS[verb] ?? ["POST"]
    if (!methods.includes(method)) {
      add(
        key,
        `use ${methods.join(" or ")} instead of ${method}`,
        `${verb} maps to ${methods.join(" or ")}`,
      )
    }

    const action = toKebab(verb)
    const isAction = !HTTP_METHODS[verb] || verb === "search"
    if (isAction && segments.at(-1) !== action) {
      add(
        key,
        `end the path with /${action}`,
        "an action is POST /<resources>/{<resource>Id}/<verb> or POST /<resources>/<verb>",
      )
    }

    for (const [index, segment] of segments.entries()) {
      const previous = segments[index - 1]
      const isSetAction = isAction && index === segments.length - 1 && segment === action
      if (!previous || isParam(segment) || isParam(previous) || isSetAction) {
        continue
      }
      if (!singletons.has(toCamel(splitWords(previous)))) {
        add(
          key,
          `replace /${previous}/${segment} with a query parameter or an {id} below /${previous}`,
          "only a POST set action may put a static segment beside an {id}",
        )
      }
    }

    const [first = "", second = ""] = segments
    const tenant = segments.length > 2 && !isParam(first) && isParam(second)
    const resources = statics
      .slice(tenant ? 1 : 0)
      .filter((segment, index, all) => !isAction || index < all.length - 1 || segment !== action)
    if (resources.length > 2) {
      add(
        key,
        `shorten ${path} to two resources`,
        "paths go at most two resources deep below a tenant prefix",
      )
    }
  }

  const byKey = new Map<string, Mount>()
  const byProcedure = new Map<Procedure, string>()
  const byTool = new Map<string, string>()
  const checked = new Map<string, Set<Procedure>>()
  const namespaces = new Set<string>()

  for (const path of lazyPaths) {
    add(
      path,
      "pass the root through unlazyRouter from @orpc/server first",
      "the check reads a lazy router only once it is loaded",
    )
  }

  for (const mount of mounts) {
    const key = mount.path.join(".")
    const namespace = mount.path.slice(0, -1)
    const leaf = mount.path.at(-1) ?? ""
    const { route } = mount.procedure["~orpc"]

    const mounted = byKey.get(key)
    if (mounted && mounted.procedure !== mount.procedure) {
      add(
        key,
        `name the procedures in ${mounted.root} and ${mount.root} apart, or mount one procedure in both`,
        "a router key points to one procedure in every root",
      )
    }
    byKey.set(key, mount)

    const otherKey = byProcedure.get(mount.procedure)
    if (otherKey && otherKey !== key) {
      add(
        key,
        `mount this procedure under one key, it is also at ${otherKey}`,
        "a procedure has one name",
      )
    }
    byProcedure.set(mount.procedure, otherKey ?? key)

    const checkedAtKey = checked.get(key) ?? new Set()
    if (checkedAtKey.has(mount.procedure)) {
      continue
    }
    checked.set(key, checkedAtKey.add(mount.procedure))

    if (namespace.length === 0) {
      add(
        key,
        `move ${key} into the router of its resource`,
        "every procedure sits in a resource router",
      )
      continue
    }

    const resource = namespace.at(-1) ?? ""
    const namespaceKey = namespace.join(".")
    if (!namespaces.has(namespaceKey) && !singletons.has(resource) && !isPlural(resource)) {
      const plural = [...namespace.slice(0, -1), toPlural(resource)].join(".")
      add(
        namespaceKey,
        `rename to ${plural}, or add ${resource} to singletons`,
        "routers are plural nouns",
      )
    }
    namespaces.add(namespaceKey)

    checkName(key, namespace, leaf, route.operationId)

    const verb = splitWords(route.operationId ?? leaf)[0] ?? ""
    if (route.path) {
      checkPath(key, resource, verb, route.method ?? "POST", route.path)
    }

    const isRead = route.method ? route.method === "GET" : verb === "list" || verb === "get"
    const tool = `${namespace.map(toSnake).join("_")}_${isRead ? "read" : "write"}`
    const action = toSnake(leaf)
    const sameTool = byTool.get(`${tool} ${action}`)
    if (sameTool && sameTool !== key) {
      add(
        key,
        `rename it, because ${tool} with action ${action} already runs ${sameTool}`,
        "each MCP tool and action map to one router key",
      )
    }
    byTool.set(`${tool} ${action}`, key)
  }

  const exceptions = options.exceptions ?? {}
  const paths = new Set([...byKey.keys(), ...namespaces])
  const results = findings.filter(finding => !Object.hasOwn(exceptions, finding.path))
  for (const [path, reason] of Object.entries(exceptions)) {
    if (!findings.some(finding => finding.path === path)) {
      results.push({
        path,
        fix: `remove the exception "${reason}"`,
        rule: paths.has(path) ? "the name now follows the convention" : "no router has this path",
      })
    }
  }

  const unique = new Map(results.map(finding => [formatFinding(finding), finding]))
  const lines = [...unique.keys()]
  const noun = lines.length === 1 ? "finding" : "findings"
  const message = `${lines.length} API naming ${noun}:\n${lines.join("\n")}`
  if (options.report) {
    console.log(message)
  } else if (lines.length > 0) {
    assert.fail(message)
  }
  return [...unique.values()]
}
