import { describe, expect, it } from "bun:test"
import { createMcpEndpoint, formatToolError, type McpTool, refuse } from "~/index"
import { callMcp } from "~/testing"

describe("refuse", () => {
  it("answers a JSON-RPC error with 401, or the status and headers given", async () => {
    const plain = refuse("Send a token.")
    const challenged = refuse("Bad token.", { headers: { "WWW-Authenticate": "Bearer" } })

    expect(plain.status).toBe(401)
    expect(await plain.json()).toEqual({
      jsonrpc: "2.0",
      error: { code: -32_000, message: "Send a token." },
      id: null,
    })
    expect(challenged.headers.get("www-authenticate")).toBe("Bearer")
    expect(refuse("Slow down.", { status: 429 }).status).toBe(429)
  })
})

describe("formatToolError", () => {
  it("leaves out an id or an issue list that is not one", () => {
    const result = formatToolError("CONFLICT", "Exists.", { id: 5, issues: "none" })
    expect(result).toEqual({
      isError: true,
      content: [{ type: "text", text: "CONFLICT: Exists." }],
    })
  })
})

describe("createMcpEndpoint", () => {
  const echo: McpTool = {
    name: "echo",
    description: "Answers its input.",
    inputSchema: { type: "object", properties: { value: { type: "string" } } },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    call: async args => ({ content: [{ type: "text", text: JSON.stringify(args) }] }),
  }
  const seen: string[] = []
  const endpoint = createMcpEndpoint<{ user: string }>({
    info: { name: "Test", version: "2.0.0" },
    instructions: ({ user }) => `Hello ${user}.`,
    tools: () => [echo],
    onServer: (_server, { user }) => void seen.push(user),
  })

  it("builds a server per request, with that caller's session", async () => {
    const params = {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: { name: "t", version: "1" },
    }
    const [ada, bob] = await Promise.all(
      ["ada", "bob"].map(user =>
        callMcp(endpoint, { user }, { version: "2025-11-25", method: "initialize", params }),
      ),
    )

    expect(JSON.parse(ada ?? "").result).toMatchObject({
      instructions: "Hello ada.",
      serverInfo: { name: "Test", version: "2.0.0" },
    })
    expect(JSON.parse(bob ?? "").result.instructions).toBe("Hello bob.")
    expect(seen).toEqual(expect.arrayContaining(["ada", "bob"]))
  })

  it("passes a call's input through without checking it against the schema", async () => {
    const params = { name: "echo", arguments: { value: 5 } }
    const body = await callMcp(
      endpoint,
      { user: "ada" },
      { version: "2026-07-28", method: "tools/call", params },
    )
    expect(JSON.parse(body).result.content[0].text).toBe('{"value":5}')
  })

  it("refuses a body over 64 KiB unless the product allows more", async () => {
    function request() {
      return new Request("http://localhost/mcp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "ping",
          params: { pad: "x".repeat(70_000) },
        }),
      })
    }
    const larger = createMcpEndpoint<{ user: string }>({
      info: { name: "Test", version: "2.0.0" },
      instructions: () => "",
      tools: () => [],
      maxRequestBodySize: 1024 * 1024,
    })
    expect((await endpoint(request(), { user: "ada" })).status).toBe(413)
    expect((await larger(request(), { user: "ada" })).status).toBe(200)
  })
})
