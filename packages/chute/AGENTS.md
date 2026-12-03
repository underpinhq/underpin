# @underpin/chute

A client for Chute's contact preference routes. Repo-wide rules (checks, changesets, releasing) are in the root `AGENTS.md`.

- **The package stays small.** It wraps the three routes a settings page needs: read the choices, set one, get the preferences link. Migration, sync and bulk calls belong outside the apps, not here.
- **One attempt per call, no cache.** A settings page shows the failure and the reader tries again. Sends retry in `@underpin/email`'s Chute transport instead.
- **Errors never quote Chute's message.** It may contain the reader's address, and apps log errors.
- **Tests never reach a network.** They run against a local `Bun.serve` stand-in for Chute.
- **Every export carries an explicit type.** `isolatedDeclarations` is on.
