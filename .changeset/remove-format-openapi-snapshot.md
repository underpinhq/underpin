---
"@underpin/mcp": minor
---

Breaking: removes `formatOpenApiSnapshot` from `@underpin/mcp/testing`. It only formatted a committed OpenAPI snapshot, and the `openapi-diff.yml` workflow from `@underpin/config` now shows a pull request's API changes without one. To keep a snapshot, set `servers` on the document and write `JSON.stringify(document, null, 2)` to the file yourself.
