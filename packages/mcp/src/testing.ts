import assert from "node:assert/strict"
import type { OpenAPI } from "@orpc/openapi"
import type { McpEndpoint } from "./index"
import { listOperations, type ToolExposure } from "./openapi"

interface ListedTool {
  name: string
  description?: string
  annotations?: object
}

/** Returns the JSON-RPC response text without the server-sent event framing. */
export async function callMcp<Session>(
  endpoint: McpEndpoint<Session>,
  session: Session,
  call: { version: string; method: string; params?: Record<string, unknown> },
): Promise<string> {
  const { version, method, params = {} } = call
  const meta = {
    "io.modelcontextprotocol/protocolVersion": version,
    "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" },
    "io.modelcontextprotocol/clientCapabilities": {},
  }
  const headers = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "mcp-protocol-version": version,
    "mcp-method": method,
    ...("name" in params && { "mcp-name": String(params.name) }),
  }
  const modern = version >= "2026-07-28"
  const body = {
    jsonrpc: "2.0",
    id: 1,
    method,
    params: modern ? { ...params, _meta: meta } : params,
  }
  const request = new Request("http://localhost/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  })
  const text = await (await endpoint(request, session)).text()
  return text.startsWith("{") ? text : (/^data: (.*)$/m.exec(text)?.[1] ?? "")
}

/** Measures tool count and JSON-RPC response bytes for both protocol versions. */
export function measureToolsList<Session>(
  endpoint: McpEndpoint<Session>,
  session: Session,
): Promise<{ version: string; count: number; bytes: number; tools: ListedTool[] }[]> {
  return Promise.all(
    ["2025-11-25", "2026-07-28"].map(async version => {
      const body = await callMcp(endpoint, session, { version, method: "tools/list" })
      const { tools } = (JSON.parse(body) as { result: { tools: ListedTool[] } }).result
      return { version, count: tools.length, bytes: new TextEncoder().encode(body).length, tools }
    }),
  )
}

/** Requires an exact match by `operationId` and a reason for each hidden operation. */
export function expectExposureComplete(
  document: OpenAPI.Document,
  exposure: Record<string, ToolExposure>,
): void {
  const ids = listOperations(document).map(({ operation }) => operation.operationId ?? "")
  const missing = ids.filter(id => !(id in exposure))
  assert.deepEqual(missing, [], "Add these operations to the exposure table")
  const stale = Object.keys(exposure).filter(id => !ids.includes(id))
  assert.deepEqual(stale, [], "These exposure entries name no operation")
  const unexplained = Object.keys(exposure).filter(id => {
    const entry = exposure[id]
    return typeof entry === "object" && "hidden" in entry && !entry.hidden
  })
  assert.deepEqual(unexplained, [], "These hidden entries give no reason")
}

/** Keep descriptions below `limit` (default 4,096 characters, Claude Code's cutoff). */
export function expectDescriptionsWithin(tools: ListedTool[], limit = 4096): void {
  for (const { name, description = "" } of tools) {
    assert.ok(description.length < limit, `${name}'s description is ${description.length} long`)
  }
}

/** Requires an explicit boolean for each of the four hints. */
export function expectAnnotationsStated(tools: ListedTool[]): void {
  for (const { name, annotations = {} } of tools) {
    for (const hint of ["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"]) {
      assert.equal(typeof Reflect.get(annotations, hint), "boolean", `${name} states no ${hint}`)
    }
  }
}

/** Pin the deployment URL while preserving the document's field order. */
export function formatOpenApiSnapshot(document: OpenAPI.Document, serverUrl: string): string {
  return `${JSON.stringify({ ...document, servers: [{ url: serverUrl }] }, null, 2)}\n`
}
