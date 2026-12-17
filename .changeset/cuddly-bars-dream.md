---
"@underpin/mcp": minor
---

Connect MCP clients through Better Auth with `@underpin/mcp/better-auth`. The provider registers public clients and gives refresh tokens a 90-day lifetime. A client can retry the same refresh request for 30 seconds if the response gets lost. Install `better-auth` and `@better-auth/oauth-provider` 1.7.29 or later in the 1.x series, plus `jose` 6.2.15 or later in the 6.x series. Check the refresh token columns in the README before enabling retries.

Use `mcpCors` from `@underpin/mcp/oauth` before authentication so browsers can read the bearer challenge. Test sign-in with `@underpin/mcp/testing/oauth` and pin the server URL in OpenAPI snapshots with `formatOpenApiSnapshot` from `@underpin/mcp/testing`.
