import {
  type CallToolResult,
  createMcpHandler,
  fromJsonSchema,
  McpServer,
} from "@modelcontextprotocol/server"

/** Every hint is required, because a client reads a missing `destructiveHint` as true. */
export interface ToolAnnotations {
  readOnlyHint: boolean
  destructiveHint: boolean
  idempotentHint: boolean
  openWorldHint: boolean
}

/** One tool: what `tools/list` shows, and what a call runs. It declares no `outputSchema`. */
export interface McpTool {
  name: string
  title?: string
  description?: string
  inputSchema: Record<string, unknown>
  annotations: ToolAnnotations
  call: (args: Record<string, unknown>, signal: AbortSignal) => Promise<CallToolResult>
}

export interface McpEndpointOptions<Session> {
  info: { name: string; version: string }
  instructions: (session: Session) => string
  tools: (session: Session) => McpTool[] | Promise<McpTool[]>
  /** Runs on each server before its tools are registered, as a call tracker needs. */
  onServer?: (server: McpServer, session: Session) => void | Promise<void>
  onError?: (error: Error) => void
}

/** Answers one MCP request for a caller whose credential was checked. */
export type McpEndpoint<Session> = (request: Request, session: Session) => Promise<Response>

/** A failure as a tool's answer: the code, one line per issue, the row's id, when to retry. */
export function formatToolError(
  code: string,
  message: string,
  { id, issues, retryAfter }: { id?: unknown; issues?: unknown; retryAfter?: string | null } = {},
): CallToolResult {
  const lines = [`${code}: ${message}`]
  for (const issue of (Array.isArray(issues) ? issues : []) as { path: []; message: string }[]) {
    // An issue about the input as a whole has an empty path, so `||` rather than `??`.
    // oxlint-disable-next-line typescript/prefer-nullish-coalescing
    lines.push(`- ${issue.path.join(".") || "input"}: ${issue.message}`)
  }
  if (typeof id === "string") lines.push(`The existing row's id is ${id}.`)
  if (retryAfter) lines.push(`Retry after ${retryAfter}s.`)
  return { isError: true, content: [{ type: "text", text: lines.join("\n") }] }
}

/** A refusal in the JSON-RPC shape an MCP client reads, 401 unless `init` says otherwise. */
export function refuse(message: string, init: ResponseInit = {}): Response {
  const body = { jsonrpc: "2.0", error: { code: -32_000, message }, id: null }
  return Response.json(body, { status: 401, ...init })
}

/** One stateless handler for every protocol version, with a server per request and caller. */
export function createMcpEndpoint<Session>(
  options: McpEndpointOptions<Session>,
): McpEndpoint<Session> {
  const { info, instructions, tools, onServer, onError } = options

  // The route validates every argument, so a tool skips a second check of its input.
  const passThrough = {
    getValidator: () => (data: unknown) => ({ valid: true, data, errorMessage: undefined }),
  } as never
  // The factory gets the `authInfo` passed to `fetch` on both protocol paths, so it holds the
  // session.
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
        server.registerTool(name, config, (args, context) => call(args, context.mcpReq.signal))
      }
      return server
    },
    { legacy: "stateless", maxRequestBodySize: 64 * 1024, onerror: onError },
  )

  return (request, session) =>
    handler.fetch(request, {
      authInfo: { token: "", clientId: "", scopes: [], extra: { session } },
    })
}
