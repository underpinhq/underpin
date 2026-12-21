# @underpin/orpc

The naming convention for oRPC procedures, REST routes and MCP tools in every product built on Underpin, and `expectRouterNaming`, a test that checks a product's routers against it. This README is the convention's single source. Agents can read it from `node_modules/@underpin/orpc/README.md` in any checkout.

```bash
bun add -d @underpin/orpc
```

`@orpc/server` is a peer dependency.

## The convention

Every operation has one name, its operationId, and every other name comes from it. The router key is the operationId with the resource noun moved to the router. The MCP tool is the router namespace plus `_read` or `_write`, and its `action` is the router leaf. Both are in snake_case.

| operationId | Router key | REST | MCP tool | MCP action |
| --- | --- | --- | --- | --- |
| `listLinks` | `links.list` | `GET /links` | `links_read` | `list` |
| `createLink` | `links.create` | `POST /links` | `links_write` | `create` |
| `updateLink` | `links.update` | `PATCH /links/{linkId}` | `links_write` | `update` |
| `deleteLink` | `links.delete` | `DELETE /links/{linkId}` | `links_write` | `delete` |
| `verifyDomain` | `domains.verify` | `POST /domains/{domainId}/verify` | `domains_write` | `verify` |
| `getDomainSetup` | `domains.getSetup` | `GET /domains/{domainId}/setup` | `domains_read` | `get_setup` |
| `getLinkStats` | `stats.getLink` | `GET /links/{linkId}/stats` | `stats_read` | `get_link` |
| `importContacts` | `contacts.import` | `POST /contacts/import` | `contacts_write` | `import` |
| `listOwnTools` | `tools.listOwn` | none, dashboard only | `tools_read` | `list_own` |
| `getAccount` | `account.get` | `GET /account` | `account_read` | `get` |

All products are early, so names change without aliases. A published consumer (an SDK, a plugin, an extension, `@underpin/email`) gets a new version in the same rollout step.

### Verbs

The standard verbs are `list`, `get`, `create`, `update` and `delete`. `list` returns rows. `get` returns one stored row or one computed result. `update` is partial.

The shared action verbs are `verify`, `send`, `schedule`, `cancel`, `pause`, `resume`, `approve`, `reject`, `accept`, `subscribe`, `unsubscribe`, `import`, `export`, `preview`, `search`, `upsert`, `duplicate`, `reorder`, `archive`, `unarchive`, `restore`, `retry`, `rotate`, `move`, `leave`, `submit` and `resolve`. A product adds a verb in its `verbs` option, with a reason. A product verb may hold several words, such as `requestChanges`. Its noun follows the first word, as in every other name: `requestAdChanges` is `ads.requestChanges`, at `POST /ads/{adId}/request-changes`.

These verbs are replaced:

| Write | Instead of |
| --- | --- |
| `delete` | `remove`, `revoke`, `disconnect` |
| `update` | `set`, `change`, `edit`, `save` |
| `create` | `add` |
| `get` or `list` | `fetch`, `find` |
| `get` | `byId`, `getById`, `get<Resource>ById` |
| `list` | `getAll`, `all` |

`archive` stays its own verb when the archived state is visible and can be undone. `submit` stays when it differs from `create`, such as claiming an existing listing. `search` means full-text search, or a read that needs a request body.

### Nouns

Use a plural noun for `list` and for operations on a set (`importContacts`, `upsertContacts`). Use a singular noun otherwise.

Write acronyms as words: `getDnsRecords`, `listApiKeys`, `getUrl`. `getURL` and `getUrl` would both become the action `get_url`, so the action could not map back to one router key.

A singleton (an account, billing, an instance) gets a singular router: `account.get`, `billing.getUsage`.

`get<Resource>` always returns the stored row. A computed figure takes a suffix: `getFunnelResults`, `getLinkStats`, `getDomainSetup`.

A lookup by a key other than the id is `get<Resource>By<Key>`: `getToolByUrl` is `tools.getByUrl`.

A variant takes a qualifier before the noun: `listOwnTools` is `tools.listOwn`. `Own`, `Editable`, `Related` and `Featured` are shared, and a product keeps its own short list in the `qualifiers` option. When a public and an admin variant would share a name, the public one keeps the plain name.

Report operations are `get<Report>Stats` under a `stats` router, so a product's reports share one `stats_read` tool with one action per report. Each report stays a typed operation in REST and the SDK.

### One name, one procedure

A router key points to the same procedure in every root router. Two procedures with the same input and output but different auth become one procedure, with auth in middleware, mounted in both roots. Different shapes get different names.

### Ids, fields and paths

Ids are named after their resource: `{linkId}`, never a bare `{id}`. A param that also accepts a natural key drops the suffix: `{site}` takes a domain, and `{contact}` takes an email.

JSON fields are camelCase. Enum values are snake_case.

Paths use plural kebab-case nouns, and the HTTP method carries the verb:

| Verb | Method |
| --- | --- |
| `list`, `get` | `GET` |
| `create` | `POST` |
| `update` | `PATCH` |
| `delete` | `DELETE` |
| `upsert` | `PUT /<resources>/{<key>}` by natural key, or `PUT /<resources>` with the key in the body when the key is personal data, such as an email address, so it stays out of URLs and access logs |
| `search` | `GET /<resources>/search`, or `POST` when it needs a body |
| any other action | `POST /<resources>/{<resource>Id}/<verb>` on an item, `POST /<resources>/<verb>` on a set, with the verb in kebab-case (`/request-changes`) |

A tenant prefix (`/workspaces/{workspaceId}`) appears only when one credential spans several tenants. Paths go at most two resources deep below it. Only a `POST` set action may put a static segment beside an `{id}` sibling. A read uses a query parameter instead: `/sites?view=overview`, not `/sites/overview`.

### MCP tools

Each resource gets at most two tools. `<resource>_read` holds the operations a `GET` route serves and carries `readOnlyHint: true`. `<resource>_write` holds every other operation, deletes included, and carries `destructiveHint: true`, because the MCP spec counts updates as destructive. A procedure without a REST route goes by its verb: `list` and `get` read, everything else writes.

The `action` argument picks the operation. Its values are the router leaves in snake_case, so `links_write` with `create` is `links.create`. A write tool never accepts a read action.

The input is a flat object: `action` is required and every other field is optional, because the Claude API rejects `anyOf` and `oneOf` at the top of a tool schema. The server validates the input against the chosen procedure's own schema. Arguments keep the API's camelCase field names. The description lists each action on one line, with its required fields.

`toMcpToolName(path, readOnly)` from `@underpin/orpc/mcp` returns a router path's namespace, tool and action. The check and `@underpin/mcp` both call it, so they split and join a router path's words the same way.

Group only where the operations' arguments mostly overlap. If a product must allow writes but not deletes, it adds single-operation tools named after the operationId in snake_case (`delete_link`) beside the grouped ones, and renames nothing.

## Check a product's routers

Call `expectRouterNaming` in a test with every root router the product mounts, keyed by the name to print:

```ts
import { expectRouterNaming } from "@underpin/orpc"
import { it } from "bun:test"
import { appRouter, restRouter } from "./orpc"

it("follows the API naming convention", () => {
  expectRouterNaming(
    { appRouter, restRouter },
    {
      verbs: { switch: "Changes the active workspace. No shared verb means that." },
      qualifiers: ["Public"],
      singletons: ["account", "instance"],
      exceptions: { "oauth.decide": "Better Auth's consent flow calls it by this name." },
    },
  )
})
```

The test fails with one line per finding. Each line names the router path, the fix with the expected name, and the rule:

```text
links.remove: rename to links.delete and the operationId to deleteLink (remove is replaced by delete)
stats.link: rename to stats.getLink (the key is the operationId getLinkStats with its noun moved to the router)
domains.get: name the procedures in appRouter and restRouter apart, or mount one procedure in both (a router key points to one procedure in every root)
```

The check reads each procedure's router path and its `route`. It checks that:

- Each router is a plural noun, unless `singletons` lists it, and each procedure sits in one.
- Each name starts with a listed verb, and no name uses a replaced one.
- The router key is the operationId with its noun moved to the router, and the operationId names the router's resource.
- Words before the noun are a listed qualifier, except in the `stats` router.
- `list` takes a plural noun, and acronyms are written as words.
- Each path is kebab-case, contains the router's resource, and names each id after the resource before it.
- Each path uses its verb's method, and an action's path ends with the verb, all its words included.
- Below a plural collection, only an `{id}` or a set action's verb follows. A `stats` segment names reports, not a collection, so it counts as a singleton in any path: `/sites/{site}/stats/pages` passes. A path goes at most two resources deep below a leading `/<resources>/{<resource>Id}` pair, which the check reads as the tenant prefix.
- A key points to one procedure in every root, and a procedure is mounted under one key.
- Each MCP tool and action map back to one router key.

A procedure without an operationId has its name checked by its router key alone. The check can't read a lazy router until it loads, so pass a root that uses one through `unlazyRouter` from `@orpc/server` first.

`exceptions` pins a finding by router path, with the reason. A pinned path skips every finding at that path. An exception that matches no finding fails, so a fixed name drops its exception.

### Adopt the check

1. Run the check with `report: true`. It prints every finding and returns them without failing, so you can count the renames before you make them.
2. Rename what the convention covers, and version each published consumer in the same step.
3. Add the product's verbs, qualifiers and singletons, each with a reason in a comment or the option itself.
4. Pin what stays as an exception, with the reason, and drop `report: true`.
