import {
  type CallToolResult,
  createMcpHandler,
  fromJsonSchema,
  McpServer,
  type ServerContext,
} from "@modelcontextprotocol/server"

/** Clients treat an omitted `destructiveHint` as true. */
export interface ToolAnnotations {
  readOnlyHint: boolean
  destructiveHint: boolean
  idempotentHint: boolean
  openWorldHint: boolean
}

/** Omit `outputSchema` to keep `tools/list` small. */
export interface McpTool {
  name: string
  title?: string
  description?: string
  /** The endpoint lists this schema but leaves validation to the tool or its route. */
  inputSchema: Record<string, unknown>
  annotations: ToolAnnotations
  call: (
    args: Record<string, unknown>,
    signal: AbortSignal,
    server?: ServerContext,
  ) => Promise<CallToolResult>
}

export interface McpEndpointOptions<Session> {
  info: { name: string; version: string }
  instructions: (session: Session) => string
  tools: (session: Session) => McpTool[] | Promise<McpTool[]>
  /** Attach call tracking here before the server registers tools. */
  onServer?: (server: McpServer, session: Session) => void | Promise<void>
  onError?: (error: Error) => void
  /** Larger bodies get a 413. Defaults to 64 KB. */
  maxRequestBodySize?: number
}

/** Authenticate the caller before passing the session. */
export type McpEndpoint<Session> = (request: Request, session: Session) => Promise<Response>

/** Formats one line per issue. Pass `retryAfter` in seconds. */
export function formatToolError(
  code: string,
  message: string,
  { id, issues, retryAfter }: { id?: unknown; issues?: unknown; retryAfter?: string | null } = {},
): CallToolResult {
  const lines = [`${code}: ${message}`]
  for (const issue of (Array.isArray(issues) ? issues : []) as { path: []; message: string }[]) {
    // An empty path refers to the whole input.
    // oxlint-disable-next-line typescript/prefer-nullish-coalescing
    lines.push(`- ${issue.path.join(".") || "input"}: ${issue.message}`)
  }
  if (typeof id === "string") lines.push(`The existing row's id is ${id}.`)
  if (retryAfter) lines.push(`Retry after ${retryAfter}s.`)
  return { isError: true, content: [{ type: "text", text: lines.join("\n") }] }
}

/** Returns a JSON-RPC error with HTTP status 401 by default. */
export function refuse(message: string, init: ResponseInit = {}): Response {
  const body = { jsonrpc: "2.0", error: { code: -32_000, message }, id: null }
  return Response.json(body, { status: 401, ...init })
}

/** Creates a stateless handler with a fresh server per request, including legacy requests. */
export function createMcpEndpoint<Session>(
  options: McpEndpointOptions<Session>,
): McpEndpoint<Session> {
  const { info, instructions, tools, onServer, onError, maxRequestBodySize = 64 * 1024 } = options

  const passThrough = {
    getValidator: () => (data: unknown) => ({ valid: true, data, errorMessage: undefined }),
  } as never
  // Both protocol versions forward `authInfo` to the server factory.
  const handler = createMcpHandler(
    async ({ authInfo }) => {
      const session = authInfo?.extra?.session as Session
      const server = new McpServer(info, { instructions: instructions(session) })
      await onServer?.(server, session)
      for (const { name, title, description, annotations, inputSchema, call } of await tools(
        session,
      )) {
        const schema = fromJsonSchema<Record<string, unknown>>(inputSchema, passThrough)
        const config = { title, description, annotations, inputSchema: schema }
        server.registerTool(name, config, (args, context) =>
          call(args, context.mcpReq.signal, context),
        )
      }
      return server
    },
    { legacy: "stateless", maxRequestBodySize, onerror: onError },
  )

  return (request, session) =>
    handler.fetch(request, {
      authInfo: { token: "", clientId: "", scopes: [], extra: { session } },
    })
}
