---
"@underpin/mcp": minor
---

Breaking: removes `formatOpenApiSnapshot` from `@underpin/mcp/testing`. It only formatted a committed OpenAPI snapshot, and the `openapi-diff.yml` workflow from `@underpin/config` now shows a pull request's API changes without one. To keep a snapshot, set `servers` on the document and write the document with `JSON.stringify(document, null, 2)` and a final newline yourself.
