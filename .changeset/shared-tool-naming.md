---
"@underpin/orpc": minor
---

New `@underpin/orpc/mcp` export: `toMcpToolName(path, readOnly)` returns the MCP namespace, tool and action of a router path, so `admin.links.list` is `admin_links_read` with `list`. `expectRouterNaming` and `@underpin/mcp` both call it, so the check and the server split and join a router path's words the same way.
