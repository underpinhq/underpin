---
"@underpin/mcp": major
---

Breaking: both adapters now build grouped tools, one `<namespace>_read` and one `<namespace>_write` tool per router namespace, as the API and MCP naming convention in the `@underpin/orpc` README describes. An `action` argument picks the operation by its router leaf in snake_case: `links_write` with `action: "create"` calls `links.create`.

- A `_read` tool holds the operations a `GET` route serves and carries `readOnlyHint: true`. A `_write` tool holds every other operation, deletes included, and carries `destructiveHint: true`. A tool exists only when the caller can use at least one of its actions.
- The input schema is one flat object: `action` is a required enum and every other field is optional. The description lists each action on one line with its required fields.
- A call with an unknown action, a missing required field or a field the action does not take fails with `BAD_REQUEST` before the operation runs. That error, and a `BAD_REQUEST` from the operation itself, names the action's required fields.
- `createOpenApiTools` reads the namespace from each exposed operation's single tag and the leaf from its `x-action` extension, and throws when an exposed operation lacks either. The README shows how a spec generated from an oRPC router gets them.
- `ToolExposure` is now `"tool" | { hidden }`. The `{ save }` and `{ report }` exposures, the `reports` option and `idempotency.onReplay` are removed. POST actions still send an `Idempotency-Key` when `idempotency` is set.
- `collectOrpcTools` reads the namespace and leaf from the router path, so a procedure with `meta.mcp` must sit inside a namespace. A nested namespace joins its path: `admin.links.list` is `admin_links_read`. A procedure with `.route({ method: "GET" })` reads, one without a method reads when its verb is `list` or `get`, and every other one writes. `OrpcToolMeta` keeps `description`, `defaults` and `omit`, and drops `name` and `annotations`. Each `OrpcTool` drops `name` and `annotations` and gains `namespace`, `action` and `readOnly`.

To migrate a product:

1. Rename operations to the convention with `expectRouterNaming` from `@underpin/orpc`.
2. With the OpenAPI adapter, add a tag that names the namespace and an `x-action` to every exposed operation. Turn each `{ save }` and `{ report }` entry into `"tool"`, drop `reports` and `onReplay`, and move text the report tool's description shared into the instructions. Reports become actions of `stats_read` (`stats.getPages`).
3. With the oRPC adapter, delete `name` and `annotations` from each `meta.mcp`, and mark reads with `.route({ method: "GET" })`. A filter that compared `tool.name` now compares `tool.namespace` and `tool.action`.
4. Update `tools/list` budgets, golden files, docs, plugin skills and anything else that names a tool. A tool call tracker records `arguments.action` beside the tool name.

Per product: Highseat replaces its save tools and its `getStats` report tool. It still releases replays of deleted rows through `onReplay`, so its write routes must handle deletion first, with `runOnce` returning `{ kind: "replace" }` from `replay` as the README's retry section describes. Slype replaces `getStats` with `stats_read` and keeps `readOnly: true`. Dirstarter `v2` drops the per-procedure annotations from `defineMcpRead` and `defineMcpCreate` and marks its reads as `GET`. Chute does not use `@underpin/mcp` yet and adopts grouped tools when it moves to the package.
