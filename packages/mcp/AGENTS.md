# @underpin/mcp

An MCP endpoint, OAuth resource metadata, tools built from an OpenAPI document, and test helpers. Repo-wide rules (checks, changesets, releasing) are in the root `AGENTS.md`.

- **Highseat's values are the defaults.** The deadline, the body cap, the error format, the annotations and the idempotency key format are constants. Add an option only when a product passes a value to it.
- **A product passes data, not code.** If a product needs glue code to fit, change the package instead, or list the glue in the pull request with the reason it stays in the product.
- **Moving product code here follows "Extracting code into a package"** in the root `AGENTS.md`.
- **A change that adds a concept must remove one.**
- **The package imports no product.** A product's call tracker plugs in through `onServer`.
- **Every export carries an explicit type.** `isolatedDeclarations` is on.
- In JSDoc, explain which inputs callers must validate. Explain protocol constraints and retry risks inline.
