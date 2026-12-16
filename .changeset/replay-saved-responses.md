---
"@underpin/idempotency": minor
---

Use `runOnce` to commit a write and its saved response in one transaction. Retry the same request to get the original result. The package includes PostgreSQL locks, HTTP header helpers and a test for concurrent retries.
