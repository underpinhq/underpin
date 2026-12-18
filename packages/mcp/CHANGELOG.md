# @underpin/mcp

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
