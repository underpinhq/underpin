import type { CallToolResult, ServerContext } from "@modelcontextprotocol/server"
import { type AnyProcedure, call, isProcedure, ORPCError, ValidationError } from "@orpc/server"
import { z } from "zod"
import { formatToolError, type McpTool, type ToolAnnotations } from "./index"

/** Declare this on a procedure's `meta.mcp` to include it in discovery. */
export interface OrpcToolMeta {
  name: string
  description: string
  annotations: ToolAnnotations & { title?: string }
  /** Functions receive the calling user. Guests get only static defaults. */
  defaults?: Record<string, unknown>
  /** Remove these keys at every depth before transforming result values. */
  omit?: readonly string[]
}

export interface OrpcTool extends OrpcToolMeta {
  path: string[]
  procedure: AnyProcedure
  inputSchema: Record<string, unknown>
}

export interface OrpcToolOptions {
  tools: readonly OrpcTool[]
  /** Select only procedures this caller may use. Names must be unique after filtering. */
  filter: (tool: OrpcTool) => boolean
  user: object | null
  context: (server: ServerContext) => object
  /** JSON replacer for each retained value, including the root. */
  transformResult?: (key: string, value: unknown, server: ServerContext, tool: OrpcTool) => unknown
  onError?: (error: Error) => void
}

function inputSchema(schema: unknown, defaults: Record<string, unknown> = {}, guest = false) {
  if (!schema) return { type: "object", properties: {} }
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
  return { ...json, required: required?.length ? required : undefined }
}

/** Collect once in router order. Keep same-name procedures for different audiences. */
export function collectOrpcTools(router: object): OrpcTool[] {
  const tools: OrpcTool[] = []
  function visit(node: object, path: string[]) {
    for (const [key, value] of Object.entries(node)) {
      if (isProcedure(value)) {
        const definition = value["~orpc"]
        // oRPC erases application metadata on AnyProcedure.
        const { mcp } = definition.meta as { mcp?: OrpcToolMeta }
        if (mcp) {
          tools.push({
            ...mcp,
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
  return tools.filter(filter).map(tool => {
    const { name, description, annotations, defaults, procedure } = tool
    const omit = new Set(tool.omit)
    return {
      name,
      title: annotations.title,
      description,
      annotations,
      inputSchema:
        !user && defaults && Object.values(defaults).some(value => typeof value === "function")
          ? inputSchema(procedure["~orpc"].inputSchema, defaults, true)
          : tool.inputSchema,
      async call(args, signal, server) {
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
                  JSON.stringify(data ?? null, (key, value) => (omit.has(key) ? undefined : value)),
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
  })
}
