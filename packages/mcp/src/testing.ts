import assert from "node:assert/strict"
import type { OpenAPI } from "@orpc/openapi"
import type { McpEndpoint } from "./index"
import { listOperations, type ToolExposure } from "./openapi"

/** A tool as `tools/list` answers it, or as `createOpenApiTools` makes it. */
interface ListedTool {
  name: string
  description?: string
  annotations?: object
}

/**
 * Sends one JSON-RPC call to an endpoint as a client of `version` sends it, and answers the
 * JSON-RPC message, off the wire. A 2026-07-28 call names its version and client in `_meta`.
 */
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
  // A 2025-era answer is one server-sent event whose data is the JSON-RPC message.
  return text.startsWith("{") ? text : (/^data: (.*)$/m.exec(text)?.[1] ?? "")
}

/**
 * The tools a caller lists on a 2025-era and a 2026-07-28 client, with their count and the bytes
 * of the answer. Most clients load the list into context every session, so a test budgets both.
 */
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

/**
 * Fails unless `exposure` names every operation of the document and nothing else, and gives a
 * reason for every hidden one, so a new route is a decision rather than a tool nobody chose.
 */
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

/** Fails if a description reaches `limit` characters. Claude Code cuts one at 4,096. */
export function expectDescriptionsWithin(tools: ListedTool[], limit = 4096): void {
  for (const { name, description = "" } of tools) {
    assert.ok(description.length < limit, `${name}'s description is ${description.length} long`)
  }
}

/** Fails unless every tool states all four hints. A client reads a missing one as the worst case. */
export function expectAnnotationsStated(tools: ListedTool[]): void {
  for (const { name, annotations = {} } of tools) {
    for (const hint of ["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"]) {
      assert.equal(typeof (annotations as never)[hint], "boolean", `${name} states no ${hint}`)
    }
  }
}

/** Fails unless every tool's name matches `pattern`, such as the verbs the API accepts. */
export function expectToolNames(tools: ListedTool[], pattern: RegExp): void {
  for (const { name } of tools) assert.match(name, pattern)
}
