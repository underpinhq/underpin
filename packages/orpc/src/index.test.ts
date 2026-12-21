import { describe, expect, it, spyOn } from "bun:test"
import { type AnyRouter, type HTTPMethod, type HTTPPath, lazy, os, type Route } from "@orpc/server"
import { expectRouterNaming, type RouterNamingOptions } from "./index"

function procedure(route: Route = {}) {
  return os.route(route).handler(() => null)
}

function findings(roots: Record<string, AnyRouter>, options: RouterNamingOptions = {}) {
  return expectRouterNaming(roots, { ...options, report: true }).map(
    ({ path, fix, rule }) => `${path}: ${fix} (${rule})`,
  )
}

function apiKeys(leaf: string, method: HTTPMethod, path: HTTPPath) {
  return { appRouter: { apiKeys: { [leaf]: procedure({ method, path }) } } }
}

const sharedList = procedure()
const log = spyOn(console, "log").mockImplementation(() => {})

describe("expectRouterNaming", () => {
  it("passes a router that follows the convention and the product's options", () => {
    const links = {
      list: procedure({ method: "GET", path: "/links", operationId: "listLinks" }),
      update: procedure({ method: "PATCH", path: "/links/{linkId}", operationId: "updateLink" }),
      search: procedure({ method: "GET", path: "/links/search", operationId: "searchLinks" }),
    }
    const appRouter = {
      links,
      domains: {
        verify: procedure({
          method: "POST",
          path: "/workspaces/{workspaceId}/sites/{siteId}/domains/{domainId}/verify",
          operationId: "verifyDomain",
        }),
        getSetup: procedure({
          method: "GET",
          path: "/domains/{domainId}/setup",
          operationId: "getDomainSetup",
        }),
      },
      stats: {
        getLink: procedure({
          method: "GET",
          path: "/links/{linkId}/stats",
          operationId: "getLinkStats",
        }),
        getPages: procedure({
          method: "GET",
          path: "/sites/{site}/stats/pages",
          operationId: "getPagesStats",
        }),
      },
      contacts: {
        import: procedure({
          method: "POST",
          path: "/contacts/import",
          operationId: "importContacts",
        }),
        upsert: procedure({
          method: "PUT",
          path: "/contacts/{email}",
          operationId: "upsertContact",
        }),
        get: procedure({ method: "GET", path: "/contacts/{contact}", operationId: "getContact" }),
      },
      tools: {
        listOwn: procedure(),
        listPublic: procedure({ operationId: "listPublicTools" }),
        getByUrl: procedure({ operationId: "getToolByUrl" }),
      },
      account: { get: procedure({ method: "GET", path: "/account", operationId: "getAccount" }) },
      ads: {
        requestChanges: procedure({
          method: "POST",
          path: "/workspaces/{workspaceId}/ads/{adId}/request-changes",
          operationId: "requestAdChanges",
        }),
      },
      workspaces: { switch: procedure() },
      oauth: { decide: procedure() },
    }

    expect(
      findings(
        { appRouter, restRouter: { links } },
        {
          verbs: {
            switch: "Changes the active workspace",
            requestChanges: "Sends an ad back to its author",
          },
          qualifiers: ["Public"],
          singletons: ["account"],
          exceptions: { oauth: "OAuth is a protocol", "oauth.decide": "Better Auth names it" },
        },
      ),
    ).toEqual([])
  })

  it("passes an upsert that keeps its key in the body", () => {
    const contacts = {
      upsert: procedure({ method: "PUT", path: "/contacts", operationId: "upsertContact" }),
    }

    expect(findings({ appRouter: { contacts } })).toEqual([])
  })

  it.each<[string, Record<string, AnyRouter>, string]>([
    [
      "a replaced verb in the key",
      { appRouter: { links: { getAll: procedure() } } },
      "links.getAll: rename to links.list (getAll is replaced by list)",
    ],
    [
      "a replaced verb in the key and the operationId",
      { appRouter: { links: { remove: procedure({ operationId: "removeLink" }) } } },
      "links.remove: rename to links.delete and the operationId to deleteLink (remove is replaced by delete)",
    ],
    [
      "a lookup by id",
      { appRouter: { links: { get: procedure({ operationId: "getLinkById" }) } } },
      "links.get: rename the operationId to getLink (getById is replaced by get, which looks up by id)",
    ],
    [
      "a verb outside the list",
      { appRouter: { links: { personal: procedure() } } },
      "links.personal: start the name with a listed verb, or add personal to verbs with a reason (personal is not a listed verb)",
    ],
    [
      "a key that differs from its operationId",
      { appRouter: { stats: { link: procedure({ operationId: "getLinkStats" }) } } },
      "stats.link: rename to stats.getLink (the key is the operationId getLinkStats with its noun moved to the router)",
    ],
    [
      "an operationId that names another resource",
      { appRouter: { stats: { getLink: procedure({ operationId: "getLinkReport" }) } } },
      "stats.getLink: rename the operationId to getLinkStats, or move the procedure to the router its noun names (the operationId names the router's resource)",
    ],
    [
      "a qualifier outside the list",
      { appRouter: { tools: { listPublic: procedure({ operationId: "listPublicTools" }) } } },
      "tools.listPublic: use a listed qualifier, or add Public to qualifiers (Public is not a listed qualifier)",
    ],
    [
      "list with a singular noun",
      { appRouter: { links: { list: procedure({ operationId: "listLink" }) } } },
      "links.list: rename the operationId to listLinks (list takes a plural noun)",
    ],
    [
      "acronyms",
      { appRouter: { dnsRecords: { getURL: procedure({ operationId: "getDNSRecordURL" }) } } },
      "dnsRecords.getURL: rename to dnsRecords.getUrl and the operationId to getDnsRecordUrl (acronyms are written as words)",
    ],
    [
      "a singular router",
      { appRouter: { instance: { get: procedure() } } },
      "instance: rename to instances, or add instance to singletons (routers are plural nouns)",
    ],
    [
      "a procedure outside a resource router",
      { appRouter: { health: procedure() } },
      "health: move health into the router of its resource (every procedure sits in a resource router)",
    ],
    [
      "a key that points to different procedures in two roots",
      {
        appRouter: { domains: { get: procedure() } },
        restRouter: { domains: { get: procedure() } },
      },
      "domains.get: name the procedures in appRouter and restRouter apart, or mount one procedure in both (a router key points to one procedure in every root)",
    ],
    [
      "one procedure under two keys",
      {
        appRouter: { domains: { list: sharedList } },
        restRouter: { domains: { listAll: sharedList } },
      },
      "domains.listAll: mount this procedure under one key, it is also at domains.list (a procedure has one name)",
    ],
    [
      "a lazy router",
      { appRouter: { links: lazy(async () => ({ default: { remove: procedure() } })) } },
      "links: pass the root through unlazyRouter from @orpc/server first (the check reads a lazy router only once it is loaded)",
    ],
    [
      "two keys that give the same MCP tool and action",
      { appRouter: { admin: { links: { list: procedure() } }, adminLinks: { list: procedure() } } },
      "adminLinks.list: rename it, because admin_links_read with action list already runs admin.links.list (each MCP tool and action map to one router key)",
    ],
    [
      "a path segment in camelCase",
      apiKeys("list", "GET", "/apiKeys"),
      "apiKeys.list: rename /apiKeys to /api-keys (path segments are kebab-case)",
    ],
    [
      "a bare id",
      apiKeys("get", "GET", "/api-keys/{id}"),
      "apiKeys.get: rename {id} to {apiKeyId}, or {apiKey} if it also takes a natural key (ids are named after their resource)",
    ],
    [
      "the wrong method for the verb",
      apiKeys("update", "PUT", "/api-keys/{apiKeyId}"),
      "apiKeys.update: use PATCH instead of PUT (update maps to PATCH)",
    ],
    [
      "an action path without its verb",
      apiKeys("rotate", "POST", "/api-keys/{apiKeyId}"),
      "apiKeys.rotate: end the path with /rotate (an action is POST /<resources>/{<resource>Id}/<verb> or POST /<resources>/<verb>)",
    ],
    [
      "a static read beside an id",
      apiKeys("getOverview", "GET", "/api-keys/overview"),
      "apiKeys.getOverview: replace /api-keys/overview with a query parameter or an {id} below /api-keys (only a POST set action may put a static segment beside an {id})",
    ],
    [
      "a path without the router's resource",
      apiKeys("list", "GET", "/keys"),
      "apiKeys.list: put the path under /api-keys, or move the procedure to the router its path names (the path names the router's resource)",
    ],
    [
      "a path three resources deep",
      apiKeys("list", "GET", "/workspaces/{workspaceId}/sites/{siteId}/teams/{teamId}/api-keys"),
      "apiKeys.list: shorten /workspaces/{workspaceId}/sites/{siteId}/teams/{teamId}/api-keys to two resources (paths go at most two resources deep below a tenant prefix)",
    ],
  ])("fails %s", (_, roots, finding) => {
    expect(findings(roots)).toEqual([finding])
  })

  it("fails an exception that matches no finding", () => {
    const appRouter = { links: { list: procedure() } }
    const exceptions = { "links.list": "Kept for the SDK", "links.fetch": "Old name" }

    expect(findings({ appRouter }, { exceptions })).toEqual([
      'links.list: remove the exception "Kept for the SDK" (the name now follows the convention)',
      'links.fetch: remove the exception "Old name" (no router has this path)',
    ])
  })

  it("throws one line per finding, or prints them in report mode", () => {
    const appRouter = { links: { remove: procedure(), fetch: procedure() } }
    const message = [
      "2 API naming findings:",
      "links.remove: rename to links.delete (remove is replaced by delete)",
      "links.fetch: rename to links.get or links.list (fetch is replaced by get or list)",
    ].join("\n")

    expect(() => expectRouterNaming({ appRouter })).toThrow(message)
    expectRouterNaming({ appRouter }, { report: true })
    expect(log).toHaveBeenCalledWith(message)
  })
})
