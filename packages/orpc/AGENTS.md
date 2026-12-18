# @underpin/orpc

The API and MCP naming convention and its check. Repo-wide rules (checks, changesets, releasing) are in the root `AGENTS.md`.

- **The README is the convention.** Products and agents read it from `node_modules`, so a rule changes in the README and in `src/index.ts` in the same pull request, with a test that fails before the change.
- **Every finding names the router path, the fix with the expected name, and the rule.** An agent fixes it from the test output alone.
- **A rule change is a minor release at least, and a major one when it fails a router that passed.** Every product that runs the check gets the new findings.
- **Every export carries an explicit type.** `isolatedDeclarations` is on.
