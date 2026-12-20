---
"@underpin/mcp": minor
---

Grouped tools now state `idempotentHint` and `openWorldHint` from their actions. A tool is idempotent only when every action is, and open-world when any action is. A `GET`, `PUT`, `PATCH` or `DELETE` action is idempotent. A `POST` action is idempotent only when the OpenAPI adapter sends it with a retry key (`idempotency`), and an oRPC procedure without a method counts as a `POST`. Set `openWorldHint: true` in an oRPC procedure's `meta.mcp` when it reaches outside the product, such as by fetching a URL.

Before, every `_write` tool claimed `idempotentHint: true` and `openWorldHint: false`. A write tool with a `POST` action and no `idempotency` now states `idempotentHint: false`, so a product that overrode the hint can drop its override.

A write past its deadline now says a repeat is safe only for an idempotent action. Otherwise it tells the agent to read the row before it repeats the call. An action with an empty description no longer leaves a trailing space on its line.
