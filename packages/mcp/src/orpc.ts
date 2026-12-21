import type { CallToolResult, ServerContext } from "@modelcontextprotocol/server"
import type { OpenAPI } from "@orpc/openapi"
import {
  type AnyProcedure,
  call,
  isProcedure,
  ORPCError,
  type TraverseContractProceduresOptions,
  traverseContractProcedures,
  ValidationError,
} from "@orpc/server"
import { type McpToolName, splitWords, toMcpToolName } from "@underpin/orpc/mcp"
import { z } from "zod"
import { groupActions, isIdempotentMethod } from "./actions"
import { formatToolError, type McpTool } from "./index"
import { listOperations } from "./openapi"

/** Declare this on a procedure's `meta.mcp` to make it an action of its namespace's tool. */
export interface OrpcToolMeta {
  /** One line in the tool's description. */
  description: string
  /** Functions receive the calling user. Guests get only static defaults. */
  defaults?: Record<string, unknown>
  /** Remove these keys at every depth before transforming result values. */
  omit?: readonly string[]
  /** Set when the procedure reaches outside the product, such as by fetching a URL. */
  openWorldHint?: boolean
}

export interface OrpcTool extends OrpcToolMeta, McpToolName {
  readOnly: boolean
  path: string[]
  procedure: AnyProcedure
  inputSchema: { properties?: Record<string, unknown>; required?: string[] }
}

export interface OrpcToolOptions {
  tools: readonly OrpcTool[]
  /** Select only procedures this caller may use. Actions must be unique per tool after filtering. */
  filter: (tool: OrpcTool) => boolean
  user: object | null
  context: (server: ServerContext) => object
  /** JSON replacer for each retained value, including the root. */
  transformResult?: (key: string, value: unknown, server: ServerContext, tool: OrpcTool) => unknown
  onError?: (error: Error) => void
}

// As `@underpin/orpc` reads it: a procedure without a method reads when its verb is list or get.
function isRead(procedure: AnyProcedure, leaf: string) {
  const { method, operationId } = procedure["~orpc"].route
  if (method) return method === "GET"
  const [verb = ""] = splitWords(operationId ?? leaf)
  return ["list", "get"].includes(verb.toLowerCase())
}

function inputSchema(
  schema: unknown,
  defaults: Record<string, unknown> = {},
  guest = false,
): OrpcTool["inputSchema"] {
  if (!schema) return {}
  if (!(schema instanceof z.ZodType)) {
    throw new TypeError("An MCP tool's procedure must take a Zod input schema")
  }

  const { $schema: _, ...json } = z.toJSONSchema(schema, {
    io: "input",
    unrepresentable: "any",
    override: ({ zodSchema, jsonSchema }) => {
      if (zodSchema._zod.def.type === "date") {
        jsonSchema.type = "string"
        jsonSchema.format = "date-time"
      }
    },
  })
  for (const [key, value] of Object.entries(defaults)) {
    const property = json.properties?.[key]
    if (property && typeof property === "object" && typeof value !== "function") {
      property.default = value
    }
  }
  const required = json.required?.filter(
    key => !Object.hasOwn(defaults, key) || (guest && typeof defaults[key] === "function"),
  )
  return { properties: json.properties, required }
}

/** Collect once in router order. Keep procedures that share an action for different audiences. */
export function collectOrpcTools(router: object): OrpcTool[] {
  const tools: OrpcTool[] = []
  function visit(node: object, path: string[]) {
    for (const [key, value] of Object.entries(node)) {
      if (isProcedure(value)) {
        const definition = value["~orpc"]
        // oRPC erases application metadata on AnyProcedure.
        const { mcp } = definition.meta as { mcp?: OrpcToolMeta }
        if (mcp) {
          if (path.length === 0) {
            throw new Error(`${key} needs a router namespace to become an MCP action`)
          }
          const readOnly = isRead(value, key)
          tools.push({
            ...mcp,
            ...toMcpToolName([...path, key], readOnly),
            readOnly,
            path: [...path, key],
            procedure: value,
            inputSchema: inputSchema(definition.inputSchema, mcp.defaults),
          })
        }
      } else if (value && typeof value === "object") {
        visit(value, [...path, key])
      }
    }
  }
  visit(router, [])
  return tools
}

function toolError(error: unknown, onError: OrpcToolOptions["onError"]): CallToolResult {
  if (!(error instanceof ORPCError) || error.code === "INTERNAL_SERVER_ERROR") {
    onError?.(error instanceof Error ? error : new Error(String(error), { cause: error }))
    return formatToolError("INTERNAL_SERVER_ERROR", "The tool failed. Try again later.")
  }
  const issues =
    error.cause instanceof ValidationError
      ? error.cause.issues.map(({ path, message }) => ({ path: path?.map(String) ?? [], message }))
      : undefined
  return formatToolError(error.code, error.message, { issues })
}

/** Bind the permitted procedures to one request. The procedure validates the merged input. */
export function createOrpcTools(options: OrpcToolOptions): McpTool[] {
  const { tools, filter, user, context, transformResult, onError } = options
  return groupActions(
    tools.filter(filter).map(tool => {
      const { namespace, action, readOnly, description, defaults, procedure, openWorldHint } = tool
      const omit = new Set(tool.omit)
      const { properties = {}, required = [] } =
        !user && defaults && Object.values(defaults).some(value => typeof value === "function")
          ? inputSchema(procedure["~orpc"].inputSchema, defaults, true)
          : tool.inputSchema
      return {
        namespace,
        tool: tool.tool,
        action,
        readOnly,
        idempotentHint: readOnly || isIdempotentMethod(procedure["~orpc"].route.method),
        openWorldHint,
        description,
        properties,
        required,
        async call(args, signal, server): Promise<CallToolResult> {
          try {
            if (!server) throw new Error("Call oRPC tools through createMcpEndpoint.")
            const input = Object.fromEntries(
              Object.entries(defaults ?? {}).flatMap(([key, value]) => {
                if (typeof value !== "function") return [[key, value]]
                return user ? [[key, value(user)]] : []
              }),
            )
            const data = await call(
              procedure,
              { ...input, ...args },
              { context: context(server), signal },
            )
            // A JSON replacer sees parents first. Strip their children before handing them to the host.
            const result =
              omit.size && transformResult
                ? JSON.parse(
                    JSON.stringify(data ?? null, (key, value) =>
                      omit.has(key) ? undefined : value,
                    ),
                  )
                : (data ?? null)
            const text = JSON.stringify(result, (key, value) => {
              if (omit.has(key)) return undefined
              return transformResult ? transformResult(key, value, server, tool) : value
            })
            return { content: [{ type: "text", text }] }
          } catch (error) {
            return toolError(error, onError)
          }
        },
      }
    }),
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
