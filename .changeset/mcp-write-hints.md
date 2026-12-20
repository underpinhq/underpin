---
"@underpin/mcp": minor
---

Grouped tools now state `idempotentHint` and `openWorldHint` from their actions. A tool is idempotent only when every action is, and open-world when any action is. A `GET`, `PUT`, `PATCH` or `DELETE` action is idempotent, and a `POST` action is idempotent only with `idempotency` in the OpenAPI adapter or `idempotentHint: true` in an oRPC procedure's `meta.mcp`. Set `openWorldHint: true` in `meta.mcp` on a procedure that reaches outside the product, such as by fetching a URL.

Before, every `_write` tool claimed `idempotentHint: true` and `openWorldHint: false`. A write tool with a `POST` action and no `idempotency` now states `idempotentHint: false`, so a product that overrode the hint can drop its override.

A write past its deadline now says a repeat is safe only for an idempotent action. Otherwise it tells the agent to read the row before it repeats the call. An action with an empty description no longer leaves a trailing space on its line.
