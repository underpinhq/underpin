import type { CallToolResult } from "@modelcontextprotocol/server"
import type { OpenAPI } from "@orpc/openapi"
import { formatToolError, type McpTool, type ToolAnnotations } from "./index"

/**
 * Whether an operation is a tool of its own, one `report` of the report tool, one half of a
 * `save` tool, which joins a create and an update of one entity, or hidden with its reason.
 */
export type ToolExposure = "tool" | { report: string } | { save: string } | { hidden: string }

export interface OpenApiToolsOptions {
  document: OpenAPI.Document
  /** Every operation of the document by `operationId`. An operation left out is no tool. */
  exposure: Record<string, ToolExposure>
  /** The tool that joins the report routes under one `report` argument, its parameters described once. */
  reports?: { name: string; title: string; description: string; parameters: Record<string, object> }
  /** Parameters the instructions describe once, which every tool lists by schema alone. */
  sharedParameters?: string[]
  /** Text cut from every operation's description, such as how to page a list. */
  descriptionCuts?: (string | RegExp)[]
  /** Sends one request to the API, such as the app's own `fetch` in process. */
  fetchApi: (request: Request) => Promise<Response>
  /** Where the API's paths start, such as `https://api.example.com/v1`. */
  baseUrl: string
  /** The caller's bearer token, passed on to the API unchanged. */
  token: string
  /** Lists only the tools that read, for a credential that cannot write. */
  readOnly?: boolean
  /** Gives each `POST` an `Idempotency-Key` built from the call. */
  idempotency?: {
    /** A keyed hash of the call, as the API's claim stores it. */
    hash: (method: string, target: string, body: string) => string
    /** Releases a replayed answer whose row is gone, so the create runs again. */
    onReplay: (key: string, answer: string) => Promise<void>
  }
  /** How long one call may run before it is stopped. */
  deadlineMs?: number
}

/** Where one tool call goes. A create names the route that reads its row, and its id parameter. */
export interface ToolRoute {
  operationId: string
  method: string
  path: string
  pathParams: string[]
  queryParams: string[]
  bodyParams: string[]
  row?: { route: ToolRoute; param: string }
}

/** An MCP tool with the route a call takes, picked by its arguments. */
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

/** Below a typical 60s database cap, so an agent hears back while it still waits. */
const DEADLINE_MS = 30_000

// A read changes nothing and answers the same until new data arrives. A write overwrites the
// fields it sends, and a repeat writes nothing more. No tool reaches outside the API.
const READ: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}
const WRITE: ToolAnnotations = { ...READ, readOnlyHint: false, destructiveHint: true }

const REPLAY_NOTICE =
  "An identical call in the last 24 hours wrote this row, so this call wrote nothing."

/** Every operation in the document, as its path, method and definition. */
export function listOperations(document: OpenAPI.Document): Operation[] {
  return Object.entries(document.paths ?? {}).flatMap(([path, item]) =>
    Object.entries(item ?? {}).flatMap(([method, operation]) =>
      operation && typeof operation === "object" && "responses" in operation
        ? [{ path, method, operation: operation as OpenAPI.OperationObject }]
        : [],
    ),
  )
}

/**
 * The path and query a call sends: each path parameter put into the template, each query
 * parameter appended, a list once per entry. An argument the route does not take is dropped.
 */
export function formatToolPath(route: ToolRoute, args: Record<string, unknown>): string {
  const query = new URLSearchParams()
  for (const name of route.queryParams) {
    for (const value of [args[name]].flat()) {
      if (value !== undefined && value !== null) query.append(name, String(value))
    }
  }
  const path = route.pathParams.reduce((template, name) => {
    const value = args[name]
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

/** The body fields route `a` takes and route `b` does not. */
function bodyOnly(a: ToolRoute, b: ToolRoute) {
  return a.bodyParams.filter(param => !b.bodyParams.includes(param))
}

function isReplayed(response: Response) {
  return response.headers.get("idempotent-replayed") === "true"
}

function badRequest(message: string) {
  return formatToolError("BAD_REQUEST", message)
}

/** A field list as a sentence writes it: `name`, `type`. */
function formatFields(names: string[]) {
  return names.map(name => `\`${name}\``).join(", ")
}

// Sorted at every depth, so a retry that lists its arguments in another order is the same body.
function sortKeys(_key: string, value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value
  return Object.fromEntries(Object.entries(value).toSorted(([a], [b]) => (a < b ? -1 : 1)))
}

function parseJson(text: string): Record<string, Record<string, unknown> | undefined> | undefined {
  return text.startsWith("{") ? JSON.parse(text) : undefined
}

/**
 * The tools an OpenAPI document's exposed operations make. A tool keeps its operation's
 * `operationId`, summary, description and input, the schemas the route validates against, so
 * the tool and the API cannot drift. A call is a request to the route with the caller's own
 * token, so the API's access rules, limits and error codes apply as they do over HTTP.
 */
export function createOpenApiTools(options: OpenApiToolsOptions): OpenApiTool[] {
  const { document, exposure, reports, sharedParameters = [], descriptionCuts = [] } = options
  const reportRoutes = new Map<string, ToolRoute>()
  const saves = new Map<string, Operation[]>()

  /** A tool's input: the path and query parameters, a shared one without its description, and the body's fields. */
  function getInput(entry: Operation): Schema {
    const parameters = getParameters(entry, "path", "query")
    const body = getBody(entry)
    const listed = parameters.map(({ name, schema }) => [
      name,
      sharedParameters.includes(name) ? omit(schema, "description") : (schema ?? {}),
    ])
    return {
      properties: { ...Object.fromEntries(listed), ...body.properties },
      required: [...parameters.filter(p => p.required).map(p => p.name), ...body.required],
    }
  }

  function createTool(
    tool: Omit<OpenApiTool, "call" | "inputSchema">,
    { properties, required }: Schema,
  ): OpenApiTool {
    const inputSchema = {
      type: "object",
      properties,
      ...(required.length > 0 && { required }),
      additionalProperties: false,
    }
    return {
      ...tool,
      inputSchema,
      call: (args, signal) => callTool(tool, args, signal),
    }
  }

  /**
   * The tool that creates a row, or updates the one a call names. Its input is one flat object,
   * because Claude's API refuses a union at the top of a tool's input, so `required` keeps what
   * both routes require, and the description states the rest.
   */
  function createSaveTool(name: string, operations: Operation[]) {
    const create = operations.find(entry => entry.method === "post")
    const update = operations.find(entry => entry.method === "patch")
    if (!create || !update) throw new Error(`${name} needs a POST and a PATCH operation`)
    const [createInput, updateInput] = [getInput(create), getInput(update)]
    const updateRoute = getRoute(update)
    const baseRoute = getRoute(create)
    // What the update's path names and the create's does not: the row's id.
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
        // The update's schema wins, without a create's default, which would mislead an update.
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
    // A path parameter every report takes, such as the site, is required.
    const common = routes[0]?.pathParams.filter(p => routes.every(r => r.pathParams.includes(p)))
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

  /**
   * Runs one call as a request to its route. The deadline is the request's signal, so an API
   * that ties its database reads to it cancels them, and frees whatever slot the call held.
   */
  async function callTool(
    tool: Omit<OpenApiTool, "call" | "inputSchema">,
    args: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<CallToolResult> {
    const { fetchApi, baseUrl, token, idempotency, deadlineMs = DEADLINE_MS } = options
    const isReport = tool.name === reports?.name
    const route = tool.findRoute(args)
    if (!route) return badRequest(`Pick a report: ${[...reportRoutes.keys()].join(", ")}.`)

    // A route drops a parameter it does not take, so a filter sent to a report without one
    // would answer unfiltered figures as if it applied.
    const { pathParams, queryParams, bodyParams } = route
    const taken = new Set([...pathParams, ...queryParams, ...bodyParams, isReport && "report"])
    const extra = Object.keys(args).filter(
      name => (args[name] ?? null) !== null && !taken.has(name),
    )
    const label = isReport ? String(args.report) : route.operationId
    if (extra.length > 0) return badRequest(`${label} takes no ${extra.join(", ")}.`)
    const missing = pathParams.filter(name => args[name] === undefined || args[name] === "")
    if (missing.length > 0) return badRequest(`Missing ${missing.join(", ")}.`)

    const deadline = AbortSignal.timeout(deadlineMs)
    const callSignal = AbortSignal.any([signal, deadline])
    const url = new URL(`${baseUrl}${formatToolPath(route, args)}`)
    const fields = Object.fromEntries(route.bodyParams.map(name => [name, args[name]]))
    const body = route.bodyParams.length > 0 ? JSON.stringify(fields, sortKeys) : undefined
    const headers = { authorization: `Bearer ${token}`, accept: "application/json" }
    // No MCP client sends a key that survives a retry, and a model repeating a call sends a new
    // JSON-RPC id, so a `POST`'s key is the call itself. A repeated `PATCH` or `DELETE` writes
    // nothing more, so it needs none.
    const key =
      idempotency && route.method === "POST"
        ? `mcp:${idempotency.hash(route.method, url.pathname + url.search, body ?? "")}`
        : undefined
    const init = {
      method: route.method,
      headers: {
        ...headers,
        ...(body !== undefined && { "content-type": "application/json" }),
        ...(key && { "idempotency-key": key }),
      },
      body,
      signal: callSignal,
    }
    async function send() {
      const response = await fetchApi(new Request(url.href, init))
      return { response, text: await response.text() }
    }

    /**
     * Whether the row a replayed create answers is gone. Only a 404 says so: a replay that stands
     * for a deleted row misleads once, and a retry that writes twice cannot be taken back.
     */
    async function isRowDeleted(text: string) {
      const id = parseJson(text)?.data?.id
      if (!route?.row || typeof id !== "string") return false
      const path = formatToolPath(route.row.route, { ...args, [route.row.param]: id })
      const request = new Request(`${baseUrl}${path}`, { headers, signal: callSignal })
      return (await fetchApi(request)).status === 404
    }

    try {
      let answer = await send()
      // The second send claims the key again, so a repeat that raced this one replays its row.
      if (key && isReplayed(answer.response) && (await isRowDeleted(answer.text))) {
        await idempotency?.onReplay(key, answer.text)
        answer = await send()
      }
      const { response, text } = answer
      if (deadline.aborted) throw deadline.reason
      if (!response.ok) {
        const { code, message, ...details } = parseJson(text)?.error ?? {}
        const retryAfter = response.headers.get("retry-after")
        return typeof code === "string" && typeof message === "string"
          ? formatToolError(code, message, { ...details, retryAfter })
          : formatToolError("INTERNAL_SERVER_ERROR", response.statusText, { retryAfter })
      }
      const notice = isReplayed(response) ? [{ type: "text" as const, text: REPLAY_NOTICE }] : []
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
