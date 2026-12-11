# @underpin/mcp

An MCP server for a product that already has a REST API. It serves the 2026-07-28 protocol and older clients from one stateless Web Fetch handler, builds its tools from the API's OpenAPI document, and answers the OAuth discovery documents a client asks for. Hono routes and TanStack Start server routes mount it directly.

```bash
bun add @underpin/mcp @modelcontextprotocol/server
```

`@orpc/openapi` is an optional peer: `@underpin/mcp/openapi` and `@underpin/mcp/testing` import its types.

## The endpoint

`createMcpEndpoint` returns `(request, session) => Promise<Response>`. Check the caller's credential first, then pass whatever the tools need as the session. Each request gets a server of its own, so a read-only caller never lists a write tool.

```ts
import { createMcpEndpoint, refuse } from "@underpin/mcp"
import { bearerChallenge } from "@underpin/mcp/oauth"

const challenge = bearerChallenge({ metadataUrl: `${MCP_URL}/.well-known/oauth-protected-resource/mcp`, scope: "read" })

const serveMcp = createMcpEndpoint<Session>({
  info: { name: "Acme", version: "1.0.0" },
  instructions: session => (session.access === "write" ? WRITE_INSTRUCTIONS : READ_INSTRUCTIONS),
  tools: session => createOpenApiTools({ ...TOOLS, token: session.token, readOnly: session.access !== "write" }),
  onServer: server => trackToolCalls(server),
  onError: error => reportError(error),
})

app.all("/mcp", async context => {
  const session = await authenticate(context.req.raw)
  if (!session) return refuse("Connect through OAuth.", { headers: { "WWW-Authenticate": challenge } })
  return serveMcp(context.req.raw, session)
})
```

`refuse(message, init)` answers a JSON-RPC error with status 401 unless `init` names another. `formatToolError(code, message, { id, issues, retryAfter })` is the error a tool answers, with the code first.

## OAuth metadata

`resourceMetadata({ resource, issuer, scopes })` answers the RFC 9728 document that points a client at the authorization server. Leave `offline_access` out of `scopes`: a refresh token is between the client and the authorization server, which lists it.

## Tools from an OpenAPI document

`createOpenApiTools` turns the document's operations into tools. Each tool keeps the operation's `operationId`, summary, description and input schema, so the tool and the API cannot drift. A call is a request to the route with the caller's own bearer token, so the API's access rules, rate limits and error codes apply as they do over HTTP.

The `exposure` table names every operation, by `operationId`:

- `"tool"`: a tool of its own. A `GET` reads, anything else writes.
- `{ report: "pages" }`: one value of the report tool's `report` argument. The `reports` option names that tool and describes its parameters once.
- `{ save: "saveGoal" }`: one half of a save tool, which joins a `POST` and a `PATCH` of one entity. A call that names the row's id updates it, and one without creates a row.
- `{ hidden: "reason" }`: no tool, with the reason written down.

Every tool states all four annotation hints. A read is read-only and idempotent. A write is destructive and idempotent.

A call refuses an argument its route does not take, because the route would drop it and answer as if it applied. Each call stops after 30 seconds (`deadlineMs`), and the deadline is the request's signal, so the API can cancel its query. With `idempotency`, a `POST` carries an `Idempotency-Key` hashed from the call, so a model that repeats a create gets the first row back. When that row was deleted since, `onReplay` releases the stored answer and the create runs again.

## Test helpers

`@underpin/mcp/testing` asserts with `node:assert`, so it works under `bun test` and `node:test`.

- `measureToolsList(endpoint, session)`: the tool count and bytes of `tools/list` on each protocol version.
- `callMcp(endpoint, session, { version, method, params })`: one JSON-RPC call, answered off the wire.
- `expectExposureComplete(document, exposure)`, `expectDescriptionsWithin(tools, 4096)`, `expectAnnotationsStated(tools)` and `expectToolNames(tools, pattern)`.

## Rules for a server's tools

These come from passing the Claude and OpenAI directory reviews:

- **Budget `tools/list`.** Most clients load it into context every session. Hold the count and the bytes in a test with `measureToolsList`, and describe a parameter every tool shares once, in the instructions.
- **Declare no `outputSchema`.** Claude Code drops it before the model sees it, and it doubles `tools/list`.
- **Keep a tool's input one flat object.** Claude's API refuses a union at the top of a tool's input.
- **Keep a description under 4,096 characters**, where Claude Code cuts it.
- **State every annotation hint.** A client reads a missing `destructiveHint` as true.
- **Leave validation to the route.** The endpoint accepts any input, and the route's own error body becomes the tool's error text.
