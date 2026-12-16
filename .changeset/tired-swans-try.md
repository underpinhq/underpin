---
"@underpin/mcp": minor
---

Pass `pathDefaults` to `createOpenApiTools` to supply omitted path parameters per connection. Callers can still override each value.

OpenAPI tools now preserve error codes and messages from top-level oRPC responses as well as nested `error` objects.
