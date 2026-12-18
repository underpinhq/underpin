# @underpin/favicon

A server-side favicon lookup. Repo-wide rules (exported types, checks, changesets, releasing) are in the root `AGENTS.md`.

- **Every download goes through `downloadPublicUrl`** from `@underpin/fetch`. Tests use a fake `download` except when checking that the real downloader refuses localhost.
- **The image type comes from the bytes.** A server's `content-type` can say anything. SVG stays refused, because it can carry script.
- For each provider, explain which misses callers can cache and what data leaves the server.
