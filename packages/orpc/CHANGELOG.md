# @underpin/orpc

## 0.3.0

### Minor Changes

- New `@underpin/orpc/mcp` export: `toMcpToolName(path, readOnly)` returns the MCP namespace, tool and action of a router path, so `admin.links.list` is `admin_links_read` with `list`. `expectRouterNaming` and `@underpin/mcp` both call it, so the check and the server split and join a router path's words the same way. ([a763c47](https://github.com/underpinhq/underpin/commit/a763c47eeac536b51c9055b5d2a9babf71032f1f))
- `expectRouterNaming` counts a `stats` path segment as a singleton, so a report path such as `/sites/{site}/stats/pages` passes without `stats` in `singletons`. A product that lists it can remove it. ([6196c54](https://github.com/underpinhq/underpin/commit/6196c547b729e59b3dc91f17e24cef3677699d99))

## 0.2.0

### Minor Changes

- A product verb in `verbs` may hold several words, such as `requestChanges`. `expectRouterNaming` then reads `ads.requestChanges` with the operationId `requestAdChanges` as that verb and expects its action path to end with `/request-changes`. Before, the check took only the first word, so no option made that path pass and the procedure needed an exception. ([a61e83c](https://github.com/underpinhq/underpin/commit/a61e83c5f03853bc2ae439670d50b26cb7b23c9e))

## 0.1.0

### Minor Changes

- First release. The README holds the API and MCP naming convention for procedures, REST routes and MCP tools. `expectRouterNaming(roots, options)` checks a product's oRPC routers against it in a test and prints each finding with the router path, the expected name and the rule. Start with `report: true` to count the renames, then pin what stays in `exceptions`. ([13a4fac](https://github.com/underpinhq/underpin/commit/13a4facb4a23e3327b74c8602a170d14f54f0e10))
