---
"@underpin/mcp": minor
---

Pass `idempotency: {}` to `createOpenApiTools` to send stable keys on POST requests. The write route can now check for deletion in its transaction without a separate GET. Existing callers can keep `hash` and `onReplay`. The adapter skips the legacy check when the OpenAPI document has no matching GET and ignores a 404 after the deadline.
