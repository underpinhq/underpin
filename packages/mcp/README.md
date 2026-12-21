# @underpin/mcp

An MCP server for a REST API or an oRPC router. It serves the 2026-07-28 protocol and older clients from one stateless Web Fetch handler, builds tools from OpenAPI operations or oRPC procedures, and answers the OAuth discovery documents a client asks for. Hono routes and TanStack Start server routes mount it directly.

```bash
bun add @underpin/mcp @modelcontextprotocol/server
```

`@orpc/openapi` is an optional peer: `@underpin/mcp/openapi` and `@underpin/mcp/testing` import its types.

## The endpoint

`createMcpEndpoint` returns `(request, session) => Promise<Response>`. Check the caller's credential first, then pass whatever the tools need as the session. Each request gets a server of its own, so a read-only caller never lists a write tool.

```ts
import { createMcpEndpoint, refuse } from "@underpin/mcp"
import { bearerChallenge, mcpCors } from "@underpin/mcp/oauth"
import { cors } from "hono/cors"

const challenge = bearerChallenge({ metadataUrl: `${MCP_URL}/.well-known/oauth-protected-resource/mcp`, scope: "read" })

const serveMcp = createMcpEndpoint<Session>({
  info: { name: "Acme", version: "1.0.0" },
  instructions: session => (session.access === "write" ? WRITE_INSTRUCTIONS : READ_INSTRUCTIONS),
  tools: session => createOpenApiTools({ ...TOOLS, token: session.token, readOnly: session.access !== "write" }),
  onServer: server => trackToolCalls(server),
  onError: error => reportError(error),
})

app.use("/mcp", cors(mcpCors))
app.all("/mcp", async context => {
  const session = await authenticate(context.req.raw)
  if (!session) return refuse("Connect through OAuth.", { headers: { "WWW-Authenticate": challenge } })
  return serveMcp(context.req.raw, session)
})
```

The endpoint answers a body over 64 KB with 413. A product whose tools take more, such as a file import, passes `maxRequestBodySize` in bytes. Its API's own limit still applies to each tool call.

`refuse(message, init)` answers a JSON-RPC error with status 401 unless `init` names another. `formatToolError(code, message, { id, issues, retryAfter })` is the error a tool answers, with the code first.

## OAuth metadata

`resourceMetadata({ resource, issuer, scopes })` answers the RFC 9728 document that points a client at the authorization server. Leave `offline_access` out of `scopes`: a refresh token is between the client and the authorization server, which lists it.

Mount `cors(mcpCors)` before authentication on the MCP route only. A browser sends `OPTIONS` without a token and needs to read `WWW-Authenticate` on a 401. Forward preflight through any proxy. Keep cookie-based routes on their own origin.

## Better Auth

Install the optional peers for `@underpin/mcp/better-auth` together. Use matching Better Auth and provider versions.

```bash
bun add better-auth@^1.7.29 @better-auth/oauth-provider@^1.7.29 jose@^6.2.15
```

Keep your JWT and client metadata plugins. Replace the OAuth provider with `mcpOAuthProvider({ resources, loginPage, postLogin })`. Pass the resource URLs you trust and your existing picker as `postLogin`. The picker doubles as the consent page. Its `consentReferenceId` must resolve the grant the signed-in user approved. The provider puts that ID in `grant_id`. It allows 20 public registrations per hour per IP and infers the application type for loopback redirects.

Each refresh gives the new token 90 days. If a response gets lost, retry the same request within 30 seconds. Better Auth stores the encrypted response on the old refresh token. Before enabling retries, check that `oauthRefreshToken` has the nullable fields `rotatedAt` and `rotationReplayExpiresAt` (dates) and `rotationReplayResponse` (string). Run your provider migrations first if any are missing.

Two helpers in `@underpin/mcp/oauth` adapt the provider's HTTP routes. Pass `withDefaultResource(request, resource)` to your auth handler to fill in a missing resource on `GET /api/auth/oauth2/authorize`. Wrap the provider's discovery response with `bearerMetadata(response)` at both authorization metadata URLs. Clients then see only the bearer support the verifier accepts.

Create a verifier once per issuer and key store. Pass your issuer URL, approved resources and a lookup for the public signing key.

```ts
import { createTokenVerifier } from "@underpin/mcp/better-auth"

const verify = createTokenVerifier({
  issuer,
  resources,
  findKey: id => db.jwks.findUnique({ where: { id }, select: { publicKey: true, alg: true } }),
})
```

`await verify(token)` checks the EdDSA signature, issuer, audience, expiry and `read` scope on every call. It rejects proof-bound tokens. Invalid tokens return `null`. Storage failures propagate. The verifier caches public keys and misses separately for one minute. It never caches grants.

Check `grantId` and `clientId` against the current grant and enforce permissions in your app. Older tokens can omit `subject`. If your app binds grants to users, reject a missing subject before querying and match the subject to the owner.

## Grouped tools

Both adapters build at most two tools per router namespace: `<namespace>_read` holds the operations a `GET` route serves, and `<namespace>_write` holds every other one, deletes included. An `action` argument picks the operation by its router leaf in snake_case, so `links_write` with `action: "create"` calls `links.create`. A tool exists only when the caller can use at least one of its actions. The naming rules for namespaces, leaves and routes are in the [`@underpin/orpc` README](https://github.com/underpinhq/underpin/blob/main/packages/orpc/README.md).

The input schema is one flat object. `action` is a required enum, and every field of every action is optional, because Claude's API refuses `anyOf`, `oneOf` and `allOf` at the top of a tool's input. A write tool drops `default` from its fields, since a create's default would read as the value an update writes.

An operation cannot take a field named `action`, since the tool's own argument has that name: building the tool throws. To expose the operation, rename the field in the operation itself, such as `type`, so the API and the tool keep one name.

The description has one line per action: the fields it requires, then its description, if any. Before calling the operation, the tool refuses an unknown action, a missing required field and a field the action does not take, and names the action's required fields. A `BAD_REQUEST` from the operation itself comes back as the operation wrote it: every required field arrived, so the error is about a value or a rule, not a missing field.

A `_read` tool is read-only, and a `_write` tool is destructive. A tool is idempotent only when every one of its actions is, because a client may repeat an idempotent call without asking. A tool is open-world when any of its actions reaches outside the product, such as by fetching a URL. Every tool states all four hints.

A `GET`, `PUT` or `DELETE` action is idempotent, as HTTP defines them. A `PATCH` action counts too, because a `PATCH` here sets fields. A `POST` action is idempotent only when the OpenAPI adapter sends it with a retry key (`idempotency`). An oRPC procedure without a method counts as a `POST`. Only an oRPC procedure can declare `openWorldHint: true`.

## Tools from an OpenAPI document

`createOpenApiTools` turns the document's operations into grouped tools. Each action keeps its operation's description (or summary) and input, so the tool and the API cannot drift. A call is a request to the route with the caller's own bearer token, so the API's access rules, rate limits and error codes apply as they do over HTTP.

Each exposed operation needs one tag, which names its router namespace (`links`, `apiKeys` or `API keys`), and an `x-action` extension holding its router leaf. Names become snake_case as `@underpin/orpc`'s check derives them. A document generated from an oRPC router gets them after generation:

```ts
import { traverseContractProcedures } from "@orpc/server"
import { listOperations } from "@underpin/mcp/openapi"

const document = await generator.generate(router)
const operations = listOperations(document).map(entry => entry.operation)
traverseContractProcedures({ router, path: [] }, ({ contract, path }) => {
  const id = contract["~orpc"].route.operationId ?? path.join(".")
  const operation = operations.find(entry => entry.operationId === id)
  if (operation) Object.assign(operation, { tags: [path.slice(0, -1).join(".")], "x-action": path.at(-1) })
})
```

A product whose tags already name its namespaces sets only `x-action`.

Pass `pathDefaults: { workspaceId: session.workspaceId }` to let callers omit `workspaceId` on routes that use it in the path. The action then no longer requires it. Callers can override it, so check access in the route. Defaults leave query parameters and request bodies unchanged.

`sharedParameters` names path and query parameters whose description the instructions give once. `descriptionCuts` removes repeated text from each action's line.

A path argument that is not a string or a number, or is empty, `.` or `..`, is refused before any request, because the URL would resolve it to a shorter path, such as an operation the exposure table hides. A query argument holding an object or an array of objects goes in oRPC's bracket form (`where[0][field]=email`). An array of plain values repeats its key.

When a request fails, the tool reads `code` and `message` from the response's `error` object or from the top level, as in oRPC. It lists each validation issue's path and message from `issues` or from oRPC's `data.issues`.

The `exposure` table names every operation, by `operationId`:

- `"tool"`: an action of its namespace's tool.
- `{ hidden: "reason" }`: no action, with the reason written down.

Each call stops after 30 seconds (`deadlineMs`), and the deadline is the request's signal, so the API can cancel its query. `findRoute({ action })` on a tool returns the route an action calls, for a product's own tests.

### Retry a create

Pass `idempotency: {}` to `createOpenApiTools` once the API can handle concurrent retries. Omit the option to send requests without a key. Without it, a `_write` tool with a `POST` action is not idempotent, and a timed-out `POST` tells the agent to read the row before it repeats the call.

```ts
const tools = createOpenApiTools({
  ...options,
  pathDefaults: { workspaceId: session.workspaceId },
  idempotency: {},
})
```

Only `POST` gets an `Idempotency-Key` header. The adapter keeps the key out of tool inputs. By default it prefixes `mcp:` to the SHA-256 digest of `POST <path and query>\n<body>`. The path includes the workspace the caller selected. The adapter sorts nested JSON fields and preserves array order. Changing the workspace, query or body changes the key.

Authorize each request and scope the key to the caller. Save the write and its response in one transaction. On a retry, return the saved response with `Idempotent-Replayed: true` so the tool tells the caller it wrote nothing. The notice assumes a 24-hour retry window. The adapter sends no follow-up read and accepts any response shape.

If a retry should recreate a deleted row, check for deletion in the write transaction while holding the lock for that key. With `runOnce` from `@underpin/idempotency`, return `{ kind: "replace" }` from `replay` only after confirming deletion. A failed read or a permissions error leaves the saved response in place. Return the new row without the replay header.

**Migrating an existing tool.** Keep `idempotency: { hash }` to preserve your existing keys.

If two identical creates should both succeed during the retry window, require an explicit `requestId` in the operation. Have the caller reuse it for retries and choose a new one for each intended create. Check the id and arguments together in the API to reject reuse with different input. A client can change its JSON-RPC id between attempts.

## Tools from an oRPC router

Install the optional peers with `bun add @orpc/server zod`. Give each procedure you want to expose a `meta.mcp` of type `OrpcToolMeta`, with the line its tool's description shows for it. The router path names the tool and the action: `links.create` is `links_write` with `action: "create"`, and `admin.links.list` is `admin_links_read` with `action: "list"`. A procedure with `.route({ method: "GET" })` reads, and one without a method reads when its verb is `list` or `get`. Every other procedure writes.

```ts
import { createMcpEndpoint } from "@underpin/mcp"
import { collectOrpcTools, createOrpcTools } from "@underpin/mcp/orpc"

const tools = collectOrpcTools(router)
const endpoint = createMcpEndpoint<Session>({
  info: { name: "Acme", version: "1.0.0" },
  instructions: session => instructionsFor(session),
  tools: session => createOrpcTools({
    tools,
    user: session.user,
    filter: tool => canCall(session, tool.procedure["~orpc"].meta),
    context: server => ({ user: session.user, headers: server.http?.req?.headers }),
    transformResult: (key, value, server) =>
      key === "url" && typeof value === "string" ? attributeLink(value, server) : value,
    onError: reportError,
  }),
})
```

Collect the router once. Each collected entry is one procedure, with its `namespace`, `action`, `readOnly` and router `path`. Two roots, one per audience, can mount the same action: collect each and join the lists, as long as the filter selects at most one per request. The endpoint registers only the tools whose actions the filter selected, so the same filter governs discovery and direct calls. Keep authorization checks in the procedure too.

Use a Zod object for input. The adapter lists dates as ISO date-time strings. Use `z.coerce.date()` to parse them. The procedure validates each call and receives the request's abort signal.

Set `defaults` in `meta.mcp` to fill missing arguments. Static values appear in the schema. Function values receive the current user and run only when `user` is non-null. Callers can override defaults, so enforce ownership in the procedure. List keys in `omit` to drop them at every depth before `transformResult` processes the remaining values during JSON serialization. Set `openWorldHint: true` on a procedure that reaches outside the product, such as by fetching a URL.

Clients see oRPC error codes, messages and validation issues. Unexpected errors and internal server errors go to `onError`. The client gets a generic failure message.

## Recording tool calls

A tracker attached in `onServer` wraps `registerTool`, so each handler receives the call's arguments first. Record `arguments.action` beside the tool name. It is one value of the tool's enum, never conversation data.

## Test helpers

`@underpin/mcp/testing` asserts with `node:assert`, so it works under `bun test` and `node:test`.

- `measureToolsList(endpoint, session)`: the tool count and bytes of `tools/list` on each protocol version.
- `callMcp(endpoint, session, { version, method, params })`: one JSON-RPC call, answered off the wire.
- `expectExposureComplete(document, exposure)`, `expectDescriptionsWithin(tools, 4096)` and `expectAnnotationsStated(tools)`.

To test OAuth, install `@modelcontextprotocol/client@^2.5.0` as a development dependency. Call `startConnection({ resource, issuer }, send)` from `@underpin/mcp/testing/oauth`. Route absolute URLs to your local app in `send(url, init)`. The helper checks browser preflight and the bearer challenge, then uses the MCP client for discovery and registration. Open `target` in your signed-in test session, approve a grant and pass the callback URL to `finish(redirect)` to exchange the code. Pass `registration` as the third argument on a second connection to reuse the client.

## Rules for a server's tools

These come from passing the Claude and OpenAI directory reviews:

- **Budget `tools/list`.** Most clients load it into context every session. Hold the count and the bytes in a test with `measureToolsList`, and describe a parameter every tool shares once, in the instructions.
- **Declare no `outputSchema`.** Claude Code drops it before the model sees it, and it doubles `tools/list`.
- **Keep a tool's input one flat object.** Claude's API refuses a union at the top of a tool's input, so grouped tools list every field as optional.
- **Keep a description under 4,096 characters**, where Claude Code cuts it.
- **State every annotation hint.** A client reads a missing `destructiveHint` as true.
- **Leave field validation to the operation.** The tool checks only the action, the required fields and unknown fields. The operation's own error becomes the tool's error text.
