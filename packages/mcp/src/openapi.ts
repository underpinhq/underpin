import type { CallToolResult } from "@modelcontextprotocol/server"
import type { OpenAPI } from "@orpc/openapi"
import { type TraverseContractProceduresOptions, traverseContractProcedures } from "@orpc/server"
import { stableJson } from "@underpin/idempotency"
import { IDEMPOTENCY_KEY, isReplayed, type RequestHash, retryKey } from "@underpin/idempotency/http"
import { toMcpToolName } from "@underpin/orpc/mcp"
import { groupActions, isIdempotentMethod, omit } from "./actions"
import { formatToolError, type McpTool } from "./index"

export type ToolExposure = "tool" | { hidden: string }

export interface OpenApiToolsOptions {
  /** Each exposed operation needs one tag, its router namespace, and an `x-action`, its router leaf. `tagOperations` sets both. */
  document: OpenAPI.Document
  exposure: Record<string, ToolExposure>
  /** Fill omitted path parameters. Callers can override them, so check access in the route. */
  pathDefaults?: Record<string, string>
  /** Tool schemas omit descriptions for these path and query parameters. */
  sharedParameters?: string[]
  /** Remove repeated text from each action's description. */
  descriptionCuts?: (string | RegExp)[]
  fetchApi: (request: Request) => Promise<Response>
  baseUrl: string
  token: string
  readOnly?: boolean
  /** Pass {} for stable POST keys. The write route must authorize and deduplicate each request. */
  idempotency?: {
    /** Keep the existing hash when migrating a route with saved responses. */
    hash?: RequestHash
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
}

export interface OpenApiTool extends McpTool {
  /** The route the call's `action` picks. */
  findRoute: (args: Record<string, unknown>) => ToolRoute | undefined
}

interface Operation {
  path: string
  method: string
  operation: OpenAPI.OperationObject<{ "x-action"?: unknown }>
}

interface Schema {
  properties: Record<string, unknown>
  required: string[]
}

interface ApiError extends Record<string, unknown> {
  data?: { issues?: unknown }
}

interface ApiResponse extends ApiError {
  error?: ApiError
}

const DEADLINE_MS = 30_000

const REPLAY_NOTICE =
  "An identical call in the last 24 hours wrote this row, so this call wrote nothing."

export function listOperations(document: OpenAPI.Document): Operation[] {
  return Object.entries(document.paths ?? {}).flatMap(([path, item]) =>
    Object.entries(item ?? {}).flatMap(([method, operation]) =>
      operation && typeof operation === "object" && "responses" in operation
        ? [{ path, method, operation: operation as Operation["operation"] }]
        : [],
    ),
  )
}

/**
 * A copy of the document with each operation of the router tagged with its router namespace, such
 * as `admin.links`, and its router leaf as `x-action`, as `createOpenApiTools` needs them.
 */
export function tagOperations(
  document: OpenAPI.Document,
  router: TraverseContractProceduresOptions["router"],
): OpenAPI.Document {
  const copy = structuredClone(document)
  const operations = new Map(
    listOperations(copy).map(({ operation }) => [operation.operationId, operation]),
  )
  traverseContractProcedures({ router, path: [] }, ({ contract, path }) => {
    const operation = operations.get(contract["~orpc"].route.operationId ?? path.join("."))
    if (operation) {
      Object.assign(operation, { tags: [path.slice(0, -1).join(".")], "x-action": path.at(-1) })
    }
  })
  return copy
}

// oRPC reads brackets as object keys and array indexes, and a repeated key as an array. A
// top-level array keeps repeated keys, so existing queries and POST retry keys stay the same. A
// nested array is indexed, because oRPC reads a lone repeated key as a string.
function appendQuery(query: URLSearchParams, name: string, value: unknown, nested = false): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      const indexed = nested || (typeof item === "object" && item !== null)
      appendQuery(query, indexed ? `${name}[${index}]` : name, item, indexed)
    })
  } else if (typeof value === "object" && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      appendQuery(query, `${name}[${key}]`, item, true)
    }
  } else if (value !== undefined && value !== null) {
    query.append(name, String(value))
  }
}

function formatSegment(value: unknown) {
  return typeof value === "string" || typeof value === "number" ? String(value) : ""
}

function formatToolPath(
  route: ToolRoute,
  pathArgs: Record<string, unknown>,
  queryArgs: Record<string, unknown>,
) {
  const query = new URLSearchParams()
  for (const name of route.queryParams) appendQuery(query, name, queryArgs[name])
  const path = route.pathParams.reduce(
    (template, name) =>
      template.replace(`{${name}}`, encodeURIComponent(formatSegment(pathArgs[name]))),
    route.path,
  )
  return query.size > 0 ? `${path}?${query}` : path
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

function parseJson(text: string): ApiResponse | undefined {
  return text.startsWith("{") ? JSON.parse(text) : undefined
}

/** Builds a read and a write tool per tag. Each call uses the caller's bearer token. */
export function createOpenApiTools(options: OpenApiToolsOptions): OpenApiTool[] {
  const { document, exposure, sharedParameters = [], descriptionCuts = [] } = options
  const { idempotency, pathDefaults = {} } = options
  const hash = idempotency?.hash?.bind(idempotency)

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

  const actions = listOperations(document).flatMap(entry => {
    const { operationId = "", tags = [], summary, description = summary ?? "" } = entry.operation
    const [tag, ...others] = tags
    const leaf = entry.operation["x-action"]
    const readOnly = entry.method === "get"
    if (exposure[operationId] !== "tool" || (options.readOnly && !readOnly)) return []
    if (!tag || others.length > 0 || typeof leaf !== "string") {
      throw new Error(`${operationId} needs one tag and an x-action to become an MCP action`)
    }
    const route = getRoute(entry)
    const idempotentHint = isIdempotentMethod(route.method) || idempotency !== undefined
    const cut = descriptionCuts.reduce<string>(
      (text, pattern) => text.replace(pattern, ""),
      description,
    )
    return {
      ...toMcpToolName([tag, leaf], readOnly),
      readOnly,
      idempotentHint,
      description: cut.replaceAll(/\s+/g, " ").trim(),
      ...getInput(entry),
      route,
      call: (args: Record<string, unknown>, signal: AbortSignal) =>
        callRoute(route, idempotentHint, args, signal),
    }
  })

  return groupActions(actions).map(tool => ({
    ...tool,
    findRoute: args =>
      actions.find(entry => entry.tool === tool.name && entry.action === args.action)?.route,
  }))

  async function callRoute(
    route: ToolRoute,
    idempotent: boolean,
    args: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<CallToolResult> {
    const { fetchApi, baseUrl, token, deadlineMs = DEADLINE_MS } = options
    const pathArgs = { ...pathDefaults, ...args }
    // `new URL` resolves these segments, so they would reach another route, such as `/sites/`.
    const invalid = route.pathParams.filter(name =>
      ["", ".", ".."].includes(formatSegment(pathArgs[name])),
    )
    if (invalid.length > 0) {
      return formatToolError(
        "BAD_REQUEST",
        `${invalid.join(", ")} must be a string or a number, not empty, \`.\` or \`..\`.`,
      )
    }

    const deadline = AbortSignal.timeout(deadlineMs)
    const callSignal = AbortSignal.any([signal, deadline])
    const url = new URL(`${baseUrl}${formatToolPath(route, pathArgs, args)}`)
    const fields = Object.fromEntries(route.bodyParams.map(name => [name, args[name]]))
    const body = route.bodyParams.length > 0 ? stableJson(fields) : undefined
    // Clients may change request ids between retries.
    const key =
      idempotency && route.method === "POST"
        ? retryKey("mcp", route.method, url.pathname + url.search, body ?? "", hash)
        : undefined
    const request = new Request(url.href, {
      method: route.method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/json",
        ...(body !== undefined && { "content-type": "application/json" }),
        ...(key && { [IDEMPOTENCY_KEY]: key }),
      },
      body,
      signal: callSignal,
    })

    try {
      const response = await fetchApi(request)
      const text = await response.text()
      if (deadline.aborted) throw deadline.reason
      if (!response.ok) {
        const failure = parseJson(text)
        const { code, message, data, ...details } = failure?.error ?? failure ?? {}
        const retryAfter = response.headers.get("retry-after")
        // oRPC puts validation issues under `data`.
        const issues = details.issues ?? data?.issues
        return typeof code === "string" && typeof message === "string"
          ? formatToolError(code, message, { ...details, issues, retryAfter })
          : formatToolError("INTERNAL_SERVER_ERROR", response.statusText, { retryAfter })
      }
      const notice = isReplayed(response.headers)
        ? [{ type: "text" as const, text: REPLAY_NOTICE }]
        : []
      return { content: [{ type: "text", text: text || "Done." }, ...notice] }
    } catch (error) {
      if (!deadline.aborted) throw error
      const ran = `This call ran past ${deadlineMs / 1000}s`
      if (route.method === "GET") {
        return formatToolError("QUERY_TIMEOUT", `${ran} and was stopped. Try a shorter date range.`)
      }
      const lost = idempotent
        ? "Read the row to see whether it took effect. Repeating the call is safe."
        : "Read the row to see whether it took effect before you repeat the call."
      return formatToolError("WRITE_TIMEOUT", `${ran}, so its answer was lost. ${lost}`)
    }
  }
}
