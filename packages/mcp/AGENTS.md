# @underpin/mcp

An MCP endpoint, OAuth resource metadata, tools built from an OpenAPI document, and test helpers. Repo-wide rules (checks, changesets, releasing) are in the root `AGENTS.md`.

- **Highseat's values are the defaults.** The deadline, the body cap, the error format, the annotations and the idempotency key format are constants. Add an option only when a product passes a value to it.
- **A product passes data, not code.** If a product needs glue code to fit, change the package instead.
- **Every adopter carries a line budget.** Its non-test MCP lines plus this package's must not grow from what the product had before it switched. A change that adds a concept must remove one.
- **The package imports no product.** A product's call tracker plugs in through `onServer`.
- **Every export carries an explicit type.** `isolatedDeclarations` is on.
- **Keep JSDoc for callers.** Explain what the caller must supply or validate. Use inline comments for protocol constraints and retry risks the code alone can't explain.
