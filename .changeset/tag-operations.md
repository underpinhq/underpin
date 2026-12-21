---
"@underpin/mcp": minor
---

New `tagOperations(document, router)` in `@underpin/mcp/openapi`. It returns a copy of a document generated from an oRPC router with each operation tagged with its router namespace and its router leaf as `x-action`, which `createOpenApiTools` needs. Replace the `traverseContractProcedures` loop the README used to show with one call:

```ts
const document = tagOperations(await generator.generate(router), router)
```

A nested namespace gets one tag with its segments joined by dots, so `admin.links.list` is tagged `admin.links` and lands in `admin_links_read`. Tool names now come from `toMcpToolName` in `@underpin/orpc/mcp`, the function the naming check uses. `ToolAction` and `OrpcTool` gain its `tool` field, and `@underpin/mcp/openapi` now imports `@orpc/server`.
