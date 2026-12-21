# @underpin/mcp

## 1.3.0

### Minor Changes

- New `tagOperations(document, router)` in `@underpin/mcp/orpc`. It returns a copy of a document generated from an oRPC router with each operation tagged with its router namespace and its router leaf as `x-action`, which `createOpenApiTools` needs. Replace the `traverseContractProcedures` loop the README used to show with one call: ([a763c47](https://github.com/underpinhq/underpin/commit/a763c47eeac536b51c9055b5d2a9babf71032f1f))

  ```ts
  const document = tagOperations(await generator.generate(router), router)
  ```

  A nested namespace gets one tag with its segments joined by dots, so `admin.links.list` is tagged `admin.links` and lands in `admin_links_read`. Tool names now come from `toMcpToolName` in `@underpin/orpc/mcp`, the function the naming check uses. `OrpcTool` gains its `tool` field.

### Patch Changes

- A `BAD_REQUEST` that an operation returns no longer ends with "`<action>` requires `<fields>`." The tool sends the call only after every required field arrived, so that error is about a value or a rule, and the line pointed the model at fields it had already sent. The tool's own refusals for an unknown action, a missing field or an unknown field still name the required fields. ([6196c54](https://github.com/underpinhq/underpin/commit/6196c547b729e59b3dc91f17e24cef3677699d99))
- Updated dependencies
  - @underpin/orpc@0.3.0

## 1.2.0

### Minor Changes

- The OpenAPI adapter refuses a path argument of `.` or `..`, or one that is not a string or a number, before sending a request. `new URL` resolved `.` and `..` to a shorter path, and any other value became an empty segment, so a call could reach an operation the exposure table hides, such as `PATCH /workspaces/{workspace}/` through an update with `id: ".."`. ([4d0f4c5](https://github.com/underpinhq/underpin/commit/4d0f4c5cb41e11621daf52d83321a6ec91c8cedb))

  A query argument holding an object or an array of objects now goes in oRPC's bracket form (`where[0][field]=email`) instead of `[object Object]`.

  A tool error lists each validation issue's path and message from oRPC's `data.issues`, so an agent sees which field failed.

  `createMcpEndpoint` takes `maxRequestBodySize` in bytes, for tools that take more than the default 64 KB, such as a file import.

  The README says how to expose an operation with a field named `action`: rename the field in the operation.

## 1.1.0

### Minor Changes

- Grouped tools now state `idempotentHint` and `openWorldHint` from their actions. A tool is idempotent only when every action is, and open-world when any action is. A `GET`, `PUT`, `PATCH` or `DELETE` action is idempotent. A `POST` action is idempotent only when the OpenAPI adapter sends it with a retry key (`idempotency`), and an oRPC procedure without a method counts as a `POST`. Set `openWorldHint: true` in an oRPC procedure's `meta.mcp` when it reaches outside the product, such as by fetching a URL. ([ef7abe7](https://github.com/underpinhq/underpin/commit/ef7abe72bbad24b5e113feb641c1904959cb40c2))

  Before, every `_write` tool claimed `idempotentHint: true` and `openWorldHint: false`. A write tool with a `POST` action and no `idempotency` now states `idempotentHint: false`, so a product that overrode the hint can drop its override.

  A write past its deadline now says a repeat is safe only for an idempotent action. Otherwise it tells the agent to read the row before it repeats the call. An action with an empty description no longer leaves a trailing space on its line.

## 1.0.0

### Major Changes

- Breaking: both adapters now build grouped tools, one `<namespace>_read` and one `<namespace>_write` tool per router namespace, as the API and MCP naming convention in the `@underpin/orpc` README describes. An `action` argument picks the operation by its router leaf in snake_case: `links_write` with `action: "create"` calls `links.create`. ([4ccbda2](https://github.com/underpinhq/underpin/commit/4ccbda211433ae20bb5629435f014f1ec39ee9bf))

  - A `_read` tool holds the operations a `GET` route serves and carries `readOnlyHint: true`. A `_write` tool holds every other operation, deletes included, and carries `destructiveHint: true`. A tool exists only when the caller can use at least one of its actions.
  - The input schema is one flat object: `action` is a required enum and every other field is optional. The description lists each action on one line with its required fields.
  - A call with an unknown action, a missing required field or a field the action does not take fails with `BAD_REQUEST` before the operation runs. That error, and a `BAD_REQUEST` from the operation itself, names the action's required fields.
  - `createOpenApiTools` reads the namespace from each exposed operation's single tag and the leaf from its `x-action` extension, and throws when an exposed operation lacks either. The README shows how a spec generated from an oRPC router gets them.
  - `ToolExposure` is now `"tool" | { hidden }`. The `{ save }` and `{ report }` exposures, the `reports` option and `idempotency.onReplay` are removed. POST actions still send an `Idempotency-Key` when `idempotency` is set.
  - `collectOrpcTools` reads the namespace and leaf from the router path, so a procedure with `meta.mcp` must sit inside a namespace. A nested namespace joins its path: `admin.links.list` is `admin_links_read`. A procedure with `.route({ method: "GET" })` reads, one without a method reads when its verb is `list` or `get`, and every other one writes. `OrpcToolMeta` keeps `description`, `defaults` and `omit`, and drops `name` and `annotations`. Each `OrpcTool` drops `name` and `annotations` and gains `namespace`, `action` and `readOnly`.

  To migrate a product:

  1. Rename operations to the convention with `expectRouterNaming` from `@underpin/orpc`.
  2. With the OpenAPI adapter, add a tag that names the namespace and an `x-action` to every exposed operation. Turn each `{ save }` and `{ report }` entry into `"tool"`, drop `reports` and `onReplay`, and move text the report tool's description shared into the instructions. Reports become actions of `stats_read` (`stats.getPages`).
  3. With the oRPC adapter, delete `name` and `annotations` from each `meta.mcp`, and mark reads with `.route({ method: "GET" })`. A filter that compared `tool.name` now compares `tool.namespace` and `tool.action`.
  4. Update `tools/list` budgets, golden files, docs, plugin skills and anything else that names a tool. A tool call tracker records `arguments.action` beside the tool name.

  Per product: Highseat replaces its save tools and its `getStats` report tool. It still releases replays of deleted rows through `onReplay`, so its write routes must handle deletion first, with `runOnce` returning `{ kind: "replace" }` from `replay` as the README's retry section describes. Slype replaces `getStats` with `stats_read` and keeps `readOnly: true`. Dirstarter `v2` drops the per-procedure annotations from `defineMcpRead` and `defineMcpCreate` and marks its reads as `GET`. Chute does not use `@underpin/mcp` yet and adopts grouped tools when it moves to the package.

## 0.6.0

### Minor Changes

- Breaking: removes `formatOpenApiSnapshot` from `@underpin/mcp/testing`. It only formatted a committed OpenAPI snapshot, and the `openapi-diff.yml` workflow from `@underpin/config` now shows a pull request's API changes without one. To keep a snapshot, set `servers` on the document and write the document with `JSON.stringify(document, null, 2)` and a final newline yourself. ([d79dcb9](https://github.com/underpinhq/underpin/commit/d79dcb9083ffa0d299692c446b742eaac7a62eec))

## 0.5.0

### Minor Changes

- Connect MCP clients through Better Auth with `@underpin/mcp/better-auth`. The provider registers public clients and gives refresh tokens a 90-day lifetime. A client can retry the same refresh request for 30 seconds if the response gets lost. Install `better-auth` and `@better-auth/oauth-provider` 1.7.29 or later in the 1.x series, plus `jose` 6.2.15 or later in the 6.x series. Check the refresh token columns in the README before enabling retries. ([66e48a5](https://github.com/underpinhq/underpin/commit/66e48a567e3f18b7da0414f3ac6fe1eec00f7bef))

  Use `mcpCors` from `@underpin/mcp/oauth` before authentication so browsers can read the bearer challenge. Test sign-in with `@underpin/mcp/testing/oauth` and pin the server URL in OpenAPI snapshots with `formatOpenApiSnapshot` from `@underpin/mcp/testing`.

## 0.4.0

### Minor Changes

- Pass `idempotency: {}` to `createOpenApiTools` to send stable keys on POST requests. The write route can now check for deletion in its transaction without a separate GET. Existing callers can keep `hash` and `onReplay`. The adapter skips the legacy check when the OpenAPI document has no matching GET and ignores a 404 after the deadline. ([d8b30b3](https://github.com/underpinhq/underpin/commit/d8b30b37feee8b8f51be40e49692b20066bb8715))

## 0.3.0

### Minor Changes

- Pass `pathDefaults` to `createOpenApiTools` to supply omitted path parameters per connection. Callers can still override each value. ([ecc0ba3](https://github.com/underpinhq/underpin/commit/ecc0ba329db2dcb71e247e9dd1418cf5df160128))

  OpenAPI tools now preserve error codes and messages from top-level oRPC responses as well as nested `error` objects.

## 0.2.0

### Minor Changes

- Expose oRPC procedures as MCP tools with `@underpin/mcp/orpc`. Mark procedures with `meta.mcp`, collect them once and filter them for each caller. Install `@orpc/server` and `zod` to use the adapter. ([543e520](https://github.com/underpinhq/underpin/commit/543e520d4b37db74c44da24e1d9a762bbaca281e))

## 0.1.1

### Patch Changes

- The type documentation now explains who validates tool inputs, when `onReplay` runs and how long a tool call can take by default. ([b8450f1](https://github.com/underpinhq/underpin/commit/b8450f18597472a2afd7c8197b50544136ba6b57))

## 0.1.0

### Minor Changes

- First release. `createMcpEndpoint` serves the 2026-07-28 MCP protocol and older clients from one stateless Web Fetch handler, with a server per request. `@underpin/mcp/oauth` answers the RFC 9728 document and the `WWW-Authenticate` challenge. `@underpin/mcp/openapi` builds tools from an OpenAPI document: a report tool, save tools that join a create and an update, annotations from the HTTP method, a call deadline and an idempotency key built from the call. `@underpin/mcp/testing` measures `tools/list` and checks the exposure table, descriptions and annotations. ([9a05022](https://github.com/underpinhq/underpin/commit/9a050228afc58be1ae67cb10d241cdf67f0299f7))
