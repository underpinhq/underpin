# @underpin/mcp

## 0.2.0

### Minor Changes

- Expose oRPC procedures as MCP tools with `@underpin/mcp/orpc`. Mark procedures with `meta.mcp`, collect them once and filter them for each caller. Install `@orpc/server` and `zod` to use the adapter. ([543e520](https://github.com/underpinhq/underpin/commit/543e520d4b37db74c44da24e1d9a762bbaca281e))

## 0.1.1

### Patch Changes

- The type documentation now explains who validates tool inputs, when `onReplay` runs and how long a tool call can take by default. ([b8450f1](https://github.com/underpinhq/underpin/commit/b8450f18597472a2afd7c8197b50544136ba6b57))

## 0.1.0

### Minor Changes

- First release. `createMcpEndpoint` serves the 2026-07-28 MCP protocol and older clients from one stateless Web Fetch handler, with a server per request. `@underpin/mcp/oauth` answers the RFC 9728 document and the `WWW-Authenticate` challenge. `@underpin/mcp/openapi` builds tools from an OpenAPI document: a report tool, save tools that join a create and an update, annotations from the HTTP method, a call deadline and an idempotency key built from the call. `@underpin/mcp/testing` measures `tools/list` and checks the exposure table, descriptions and annotations. ([9a05022](https://github.com/underpinhq/underpin/commit/9a050228afc58be1ae67cb10d241cdf67f0299f7))
