import type { CallToolResult } from "@modelcontextprotocol/server"
import type { OpenAPI } from "@orpc/openapi"
import { stableJson } from "@underpin/idempotency"
import { IDEMPOTENCY_KEY, isReplayed, type RequestHash, retryKey } from "@underpin/idempotency/http"
import { formatToolError, type McpTool, type ToolAnnotations } from "./index"

/** Give a POST and PATCH the same `save` name to combine them into one tool. */
export type ToolExposure = "tool" | { report: string } | { save: string } | { hidden: string }

export interface OpenApiToolsOptions {
  document: OpenAPI.Document
  exposure: Record<string, ToolExposure>
  /** Supply this tool for routes selected by the `report` argument. */
  reports?: { name: string; title: string; description: string; parameters: Record<string, object> }
  /** Fill omitted path parameters. Callers can override them, so check access in the route. */
  pathDefaults?: Record<string, string>
  /** Tool schemas omit descriptions for these path and query parameters. */
  sharedParameters?: string[]
  /** Remove repeated text from standalone tool descriptions. */
  descriptionCuts?: (string | RegExp)[]
  fetchApi: (request: Request) => Promise<Response>
  baseUrl: string
  token: string
  readOnly?: boolean
  /** Pass {} for stable POST keys. The write route must authorize and deduplicate each request. */
  idempotency?: {
    /** Keep the existing hash when migrating a route with saved responses. */
    hash?: RequestHash
    /** Legacy only. Release this exact answer if a declared GET reliably signals deletion with 404. */
    onReplay?: (key: string, answer: string) => Promise<void>
  }
  /** The request signal aborts after 30 seconds by default so the API can cancel queries. */
  deadlineMs?: number
}

export interface ToolRoute {
  operationId: string
  method: string
  path: string
  pathParams: string[]
  queryParams: string[]
  bodyParams: string[]
  /** GET route and id parameter used to check a replayed create. */
  row?: { route: ToolRoute; param: string }
}

export interface OpenApiTool extends McpTool {
  findRoute: (args: Record<string, unknown>) => ToolRoute | undefined
}

interface Operation {
  path: string
  method: string
  operation: OpenAPI.OperationObject
}

interface Schema {
  properties: Record<string, unknown>
  required: string[]
}

interface ApiResponse extends Record<string, unknown> {
  data?: { id?: unknown }
  error?: Record<string, unknown>
}

const DEADLINE_MS = 30_000

// Reads and writes assume retries have no extra effect and tools stay within the API.
const READ: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}
const WRITE: ToolAnnotations = { ...READ, readOnlyHint: false, destructiveHint: true }

const REPLAY_NOTICE =
  "An identical call in the last 24 hours wrote this row, so this call wrote nothing."

export function listOperations(document: OpenAPI.Document): Operation[] {
  return Object.entries(document.paths ?? {}).flatMap(([path, item]) =>
    Object.entries(item ?? {}).flatMap(([method, operation]) =>
      operation && typeof operation === "object" && "responses" in operation
        ? [{ path, method, operation: operation as OpenAPI.OperationObject }]
        : [],
    ),
  )
}

function formatToolPath(
  route: ToolRoute,
  pathArgs: Record<string, unknown>,
  queryArgs: Record<string, unknown>,
) {
  const query = new URLSearchParams()
  for (const name of route.queryParams) {
    for (const value of [queryArgs[name]].flat()) {
      if (value !== undefined && value !== null) query.append(name, String(value))
    }
  }
  const path = route.pathParams.reduce((template, name) => {
    const value = pathArgs[name]
    const text = typeof value === "string" || typeof value === "number" ? String(value) : ""
    return template.replace(`{${name}}`, encodeURIComponent(text))
  }, route.path)
  return query.size > 0 ? `${path}?${query}` : path
}

function omit(object: unknown, key: string) {
  if (!object || typeof object !== "object") return object
  return Object.fromEntries(Object.entries(object).filter(([name]) => name !== key))
}

function getParameters({ operation }: Operation, ...places: string[]) {
  const parameters = (operation.parameters ?? []) as OpenAPI.ParameterObject[]
  return parameters.filter(parameter => places.includes(parameter.in))
}

function getBody({ operation }: Operation): Schema {
  const body = operation.requestBody as OpenAPI.RequestBodyObject | undefined
  const schema = body?.content["application/json"]?.schema as Partial<Schema> | undefined
  return { properties: schema?.properties ?? {}, required: schema?.required ?? [] }
}

function getRoute(entry: Operation): ToolRoute {
  return {
    operationId: entry.operation.operationId ?? "",
    method: entry.method.toUpperCase(),
    path: entry.path,
    pathParams: getParameters(entry, "path").map(({ name }) => name),
    queryParams: getParameters(entry, "query").map(({ name }) => name),
    bodyParams: Object.keys(getBody(entry).properties),
  }
}

function bodyOnly(a: ToolRoute, b: ToolRoute) {
  return a.bodyParams.filter(param => !b.bodyParams.includes(param))
}

function badRequest(message: string) {
  return formatToolError("BAD_REQUEST", message)
}

function formatFields(names: string[]) {
  return names.map(name => `\`${name}\``).join(", ")
}

function parseJson(text: string): ApiResponse | undefined {
  return text.startsWith("{") ? JSON.parse(text) : undefined
}

/** Builds tools from exposed operations. Each call uses the caller's bearer token. */
export function createOpenApiTools(options: OpenApiToolsOptions): OpenApiTool[] {
  const { document, exposure, reports, sharedParameters = [], descriptionCuts = [] } = options
  const { idempotency, pathDefaults = {} } = options
  const hash = idempotency?.hash?.bind(idempotency)
  const reportRoutes = new Map<string, ToolRoute>()
  const saves = new Map<string, Operation[]>()

  function getInput(entry: Operation): Schema {
    const parameters = getParameters(entry, "path", "query")
    const body = getBody(entry)
    const listed = parameters.map(({ name, schema }) => [
      name,
      sharedParameters.includes(name) ? omit(schema, "description") : (schema ?? {}),
    ])
    const required = parameters
      .filter(p => p.required && (p.in !== "path" || !Object.hasOwn(pathDefaults, p.name)))
      .map(p => p.name)
    return {
      properties: { ...Object.fromEntries(listed), ...body.properties },
      required: [...required, ...body.required],
    }
  }

  function createTool(
    tool: Omit<OpenApiTool, "call" | "inputSchema">,
    { properties, required }: Schema,
  ): OpenApiTool {
    const listed = required.length > 0 ? { required } : {}
    const inputSchema = { type: "object", properties, ...listed, additionalProperties: false }
    return { ...tool, inputSchema, call: (args, signal) => callTool(tool, args, signal) }
  }

  // Claude rejects top-level unions. Only fields required by both routes can be mandatory.
  function createSaveTool(name: string, operations: Operation[]) {
    const create = operations.find(entry => entry.method === "post")
    const update = operations.find(entry => entry.method === "patch")
    if (!create || !update) throw new Error(`${name} needs a POST and a PATCH operation`)
    const [createInput, updateInput] = [getInput(create), getInput(update)]
    const updateRoute = getRoute(update)
    const baseRoute = getRoute(create)
    const targets = updateRoute.pathParams.filter(param => !baseRoute.pathParams.includes(param))
    if (!targets[0]) throw new Error(`${name} needs a PATCH path that names the row`)
    const row = { route: { ...updateRoute, method: "GET" }, param: targets[0] }
    const createRoute = { ...baseRoute, row }
    const required = updateInput.required.filter(param => createInput.required.includes(param))
    const [createOnly, updateOnly] = [
      bodyOnly(baseRoute, updateRoute),
      bodyOnly(updateRoute, baseRoute),
    ]
    const defaults = Object.entries(createInput.properties).flatMap(([field, schema]) => {
      const value = (schema as { default?: unknown }).default
      return (value ?? null) === null ? [] : [`\`${field}\` is ${JSON.stringify(value)}`]
    })

    return createTool(
      {
        name,
        title: `${create.operation.summary}, or update one`,
        description: [
          create.operation.description,
          update.operation.description,
          `With ${formatFields(targets)} it updates that row and changes only the fields sent.`,
          `Without it, it creates a row, which needs ${formatFields(createInput.required.filter(p => !required.includes(p)))}.`,
          ...(defaults.length > 0 ? [`A new row's ${defaults.join(", ")} unless sent.`] : []),
          ...(createOnly.length > 0 ? [`Only a create takes ${formatFields(createOnly)}.`] : []),
          ...(updateOnly.length > 0 ? [`Only an update takes ${formatFields(updateOnly)}.`] : []),
        ].join("\n"),
        annotations: WRITE,
        findRoute: args =>
          targets.some(param => args[param] !== undefined && args[param] !== null)
            ? updateRoute
            : createRoute,
      },
      {
        // Create defaults could overwrite existing values on update.
        properties: Object.fromEntries(
          Object.entries({ ...createInput.properties, ...updateInput.properties }).map(
            ([field, schema]) => [field, omit(schema, "default")],
          ),
        ),
        required,
      },
    )
  }

  const tools = listOperations(document).flatMap(entry => {
    const exposed = exposure[entry.operation.operationId ?? ""]
    if (!exposed || (typeof exposed === "object" && "hidden" in exposed)) return []
    if (typeof exposed === "object" && "save" in exposed) {
      saves.set(exposed.save, [...(saves.get(exposed.save) ?? []), entry])
      return []
    }
    const route = getRoute(entry)
    if (typeof exposed === "object") {
      reportRoutes.set(exposed.report, route)
      return []
    }
    const { summary, description = summary } = entry.operation
    return createTool(
      {
        name: route.operationId,
        title: summary,
        description: descriptionCuts.reduce((text, cut) => text?.replace(cut, ""), description),
        annotations: entry.method === "get" ? READ : WRITE,
        findRoute: () => route,
      },
      getInput(entry),
    )
  })

  if (reports && reportRoutes.size > 0) {
    const routes = [...reportRoutes.values()]
    const common = routes[0]?.pathParams.filter(
      name => !Object.hasOwn(pathDefaults, name) && routes.every(r => r.pathParams.includes(name)),
    )
    const report = { enum: [...reportRoutes.keys()] }
    tools.unshift(
      createTool(
        {
          ...reports,
          annotations: READ,
          findRoute: args =>
            typeof args.report === "string" ? reportRoutes.get(args.report) : undefined,
        },
        { properties: { report, ...reports.parameters }, required: [...(common ?? []), "report"] },
      ),
    )
  }

  const all = [...tools, ...[...saves].map(([name, entries]) => createSaveTool(name, entries))]
  return options.readOnly ? all.filter(tool => tool.annotations.readOnlyHint) : all

  async function callTool(
    tool: Omit<OpenApiTool, "call" | "inputSchema">,
    args: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<CallToolResult> {
    const { fetchApi, baseUrl, token, deadlineMs = DEADLINE_MS } = options
    const isReport = tool.name === reports?.name
    const route = tool.findRoute(args)
    if (!route) return badRequest(`Pick a report: ${[...reportRoutes.keys()].join(", ")}.`)

    // A route could silently ignore an unsupported filter and return unfiltered figures.
    const { pathParams, queryParams, bodyParams } = route
    const taken = new Set([...pathParams, ...queryParams, ...bodyParams, isReport && "report"])
    const extra = Object.keys(args).filter(
      name => (args[name] ?? null) !== null && !taken.has(name),
    )
    const label = isReport ? String(args.report) : route.operationId
    if (extra.length > 0) return badRequest(`${label} takes no ${extra.join(", ")}.`)
    const pathArgs = { ...pathDefaults, ...args }
    const missing = pathParams.filter(name => pathArgs[name] === undefined || pathArgs[name] === "")
    if (missing.length > 0) return badRequest(`Missing ${missing.join(", ")}.`)

    const deadline = AbortSignal.timeout(deadlineMs)
    const callSignal = AbortSignal.any([signal, deadline])
    const url = new URL(`${baseUrl}${formatToolPath(route, pathArgs, args)}`)
    const fields = Object.fromEntries(route.bodyParams.map(name => [name, args[name]]))
    const body = route.bodyParams.length > 0 ? stableJson(fields) : undefined
    const headers = { authorization: `Bearer ${token}`, accept: "application/json" }
    // Clients may change request ids between retries.
    const key =
      idempotency && route.method === "POST"
        ? retryKey("mcp", route.method, url.pathname + url.search, body ?? "", hash)
        : undefined
    const init = {
      method: route.method,
      headers: {
        ...headers,
        ...(body !== undefined && { "content-type": "application/json" }),
        ...(key && { [IDEMPOTENCY_KEY]: key }),
      },
      body,
      signal: callSignal,
    }
    async function send() {
      callSignal.throwIfAborted()
      const response = await fetchApi(new Request(url.href, init))
      const replayed = response.ok && isReplayed(response.headers)
      return { response, text: await response.text(), replayed }
    }

    // Only a 404 justifies another create. Retrying on a transient error risks a duplicate.
    async function isRowDeleted(text: string) {
      const row = route?.row
      if (!row || !document.paths?.[row.route.path]?.get) return false
      const id = parseJson(text)?.data?.id
      if (typeof id !== "string" || !id) return false
      const path = formatToolPath(row.route, { ...pathArgs, [row.param]: id }, args)
      const request = new Request(`${baseUrl}${path}`, { headers, signal: callSignal })
      return (await fetchApi(request)).status === 404
    }

    try {
      let answer = await send()
      callSignal.throwIfAborted()
      // Reuse the key so concurrent retries share one result.
      if (key && idempotency?.onReplay && answer.replayed && (await isRowDeleted(answer.text))) {
        callSignal.throwIfAborted()
        await idempotency.onReplay(key, answer.text)
        answer = await send()
      }
      const { response, text, replayed } = answer
      if (deadline.aborted) throw deadline.reason
      if (!response.ok) {
        const failure = parseJson(text)
        const { code, message, ...details } = failure?.error ?? failure ?? {}
        const retryAfter = response.headers.get("retry-after")
        return typeof code === "string" && typeof message === "string"
          ? formatToolError(code, message, { ...details, retryAfter })
          : formatToolError("INTERNAL_SERVER_ERROR", response.statusText, { retryAfter })
      }
      const notice = replayed ? [{ type: "text" as const, text: REPLAY_NOTICE }] : []
      return { content: [{ type: "text", text: text || "Done." }, ...notice] }
    } catch (error) {
      if (!deadline.aborted) throw error
      const ran = `This call ran past ${deadlineMs / 1000}s`
      if (tool.annotations.readOnlyHint) {
        return formatToolError("QUERY_TIMEOUT", `${ran} and was stopped. Try a shorter date range.`)
      }
      const lost = "Read the row to see whether it took effect. Repeating the call is safe."
      return formatToolError("WRITE_TIMEOUT", `${ran}, so its answer was lost. ${lost}`)
    }
  }
}
