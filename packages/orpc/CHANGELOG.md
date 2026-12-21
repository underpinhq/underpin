# @underpin/orpc

## 0.2.0

### Minor Changes

- A product verb in `verbs` may hold several words, such as `requestChanges`. `expectRouterNaming` then reads `ads.requestChanges` with the operationId `requestAdChanges` as that verb and expects its action path to end with `/request-changes`. Before, the check took only the first word, so no option made that path pass and the procedure needed an exception. ([a61e83c](https://github.com/underpinhq/underpin/commit/a61e83c5f03853bc2ae439670d50b26cb7b23c9e))

## 0.1.0

### Minor Changes

- First release. The README holds the API and MCP naming convention for procedures, REST routes and MCP tools. `expectRouterNaming(roots, options)` checks a product's oRPC routers against it in a test and prints each finding with the router path, the expected name and the rule. Start with `report: true` to count the renames, then pin what stays in `exceptions`. ([13a4fac](https://github.com/underpinhq/underpin/commit/13a4facb4a23e3327b74c8602a170d14f54f0e10))
