import { afterEach, beforeEach, describe, expect, it, type Mock, spyOn } from "bun:test"
import { type AnyRouter, lazy, os, type Route } from "@orpc/server"
import { expectRouterNaming, type RouterNamingOptions } from "./index"

function procedure(route: Route = {}) {
  return os.route(route).handler(() => null)
}

function findings(roots: Record<string, AnyRouter>, options: RouterNamingOptions = {}) {
  return expectRouterNaming(roots, { ...options, report: true }).map(
    ({ path, fix, rule }) => `${path}: ${fix} (${rule})`,
  )
}

let log: Mock<typeof console.log>

beforeEach(() => {
  log = spyOn(console, "log").mockImplementation(() => {})
})

afterEach(() => {
  log.mockRestore()
})

describe("expectRouterNaming", () => {
  it("passes a router that follows the convention", () => {
    const appRouter = {
      links: {
        list: procedure({ method: "GET", path: "/links", operationId: "listLinks" }),
        get: procedure({ method: "GET", path: "/links/{linkId}", operationId: "getLink" }),
        create: procedure({ method: "POST", path: "/links", operationId: "createLink" }),
        update: procedure({ method: "PATCH", path: "/links/{linkId}", operationId: "updateLink" }),
        delete: procedure({ method: "DELETE", path: "/links/{linkId}", operationId: "deleteLink" }),
      },
      domains: {
        verify: procedure({
          method: "POST",
          path: "/workspaces/{workspaceId}/domains/{domainId}/verify",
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
      },
      sites: {
        get: procedure({ method: "GET", path: "/sites/{site}", operationId: "getSite" }),
      },
      tools: {
        listOwn: procedure(),
        getByUrl: procedure({ operationId: "getToolByUrl" }),
      },
      apiKeys: {
        list: procedure({ method: "GET", path: "/account/api-keys", operationId: "listApiKeys" }),
      },
      account: {
        get: procedure({ method: "GET", path: "/account", operationId: "getAccount" }),
      },
    }

    expect(() => expectRouterNaming({ appRouter }, { singletons: ["account"] })).not.toThrow()
  })

  describe("verbs", () => {
    it.each([
      [
        { remove: procedure() },
        "links.remove: rename to links.delete (remove is replaced by delete)",
      ],
      [
        { remove: procedure({ operationId: "removeLink" }) },
        "links.remove: rename to links.delete and the operationId to deleteLink (remove is replaced by delete)",
      ],
      [
        { fetch: procedure() },
        "links.fetch: rename to links.get or links.list (fetch is replaced by get or list)",
      ],
      [{ getAll: procedure() }, "links.getAll: rename to links.list (getAll is replaced by list)"],
      [
        { getById: procedure() },
        "links.getById: rename to links.get (getById is replaced by get, which looks up by id)",
      ],
      [{ byId: procedure() }, "links.byId: rename to links.get (byId is replaced by get)"],
      [
        { delete: procedure({ operationId: "revokeLink" }) },
        "links.delete: rename the operationId to deleteLink (revoke is replaced by delete)",
      ],
      [
        { get: procedure({ operationId: "getLinkById" }) },
        "links.get: rename the operationId to getLink (getById is replaced by get, which looks up by id)",
      ],
      [
        { personal: procedure() },
        "links.personal: start the name with a listed verb, or add personal to verbs with a reason (personal is not a listed verb)",
      ],
    ])("names the replacement for %o", (links, finding) => {
      expect(findings({ appRouter: { links } })).toEqual([finding])
    })

    it("accepts a verb the product adds", () => {
      const appRouter = { workspaces: { switch: procedure() } }

      expect(
        findings({ appRouter }, { verbs: { switch: "Changes the active workspace" } }),
      ).toEqual([])
    })
  })

  describe("operationIds", () => {
    it("asks for the key the operationId gives", () => {
      const appRouter = { stats: { link: procedure({ operationId: "getLinkStats" }) } }

      expect(findings({ appRouter })).toEqual([
        "stats.link: rename to stats.getLink (the key is the operationId getLinkStats with its noun moved to the router)",
      ])
    })

    it.each([
      ["links", "list", "listUrls", "listLinks"],
      ["tools", "listOwn", "listOwnItems", "listOwnTools"],
      ["stats", "getLink", "getLinkReport", "getLinkStats"],
    ])(
      "fails %s.%s with operationId %s, which names another resource",
      (resource, leaf, operationId, expected) => {
        const appRouter = { [resource]: { [leaf]: procedure({ operationId }) } }

        expect(findings({ appRouter })).toEqual([
          `${resource}.${leaf}: rename the operationId to ${expected}, or move the procedure to the router its noun names (the operationId names the router's resource)`,
        ])
      },
    )

    it("fails a qualifier the lists lack, until the product adds it", () => {
      const appRouter = { tools: { listPublic: procedure({ operationId: "listPublicTools" }) } }

      expect(findings({ appRouter })).toEqual([
        "tools.listPublic: use a listed qualifier, or add Public to qualifiers (Public is not a listed qualifier)",
      ])
      expect(findings({ appRouter }, { qualifiers: ["Public"] })).toEqual([])
    })

    it("fails list with a singular noun", () => {
      const appRouter = { links: { list: procedure({ operationId: "listLink" }) } }

      expect(findings({ appRouter })).toEqual([
        "links.list: rename the operationId to listLinks (list takes a plural noun)",
      ])
    })

    it("asks for acronyms written as words", () => {
      const appRouter = { dnsRecords: { getURL: procedure({ operationId: "getDNSRecordURL" }) } }

      expect(findings({ appRouter })).toEqual([
        "dnsRecords.getURL: rename to dnsRecords.getUrl and the operationId to getDnsRecordUrl (acronyms are written as words)",
      ])
    })
  })

  describe("routers", () => {
    it("fails a singular router, until the product lists it as a singleton", () => {
      const appRouter = { instance: { get: procedure(), update: procedure() } }

      expect(findings({ appRouter })).toEqual([
        "instance: rename to instances, or add instance to singletons (routers are plural nouns)",
      ])
      expect(findings({ appRouter }, { singletons: ["instance"] })).toEqual([])
    })

    it("fails a procedure outside a resource router", () => {
      expect(findings({ appRouter: { health: procedure() } })).toEqual([
        "health: move health into the router of its resource (every procedure sits in a resource router)",
      ])
    })

    it("fails a key that points to different procedures in two roots", () => {
      const appRouter = { domains: { get: procedure() } }
      const restRouter = { domains: { get: procedure() } }

      expect(findings({ appRouter, restRouter })).toEqual([
        "domains.get: name the procedures in appRouter and restRouter apart, or mount one procedure in both (a router key points to one procedure in every root)",
      ])
    })

    it("passes one procedure mounted at the same key in two roots", () => {
      const linksRouter = {
        list: procedure({ method: "GET", path: "/links", operationId: "listLinks" }),
      }

      expect(
        findings({ appRouter: { links: linksRouter }, restRouter: { links: linksRouter } }),
      ).toEqual([])
    })

    it("fails one procedure mounted under two keys", () => {
      const list = procedure()

      expect(
        findings({ appRouter: { domains: { list } }, restRouter: { domains: { listAll: list } } }),
      ).toEqual([
        "domains.listAll: mount this procedure under one key, it is also at domains.list (a procedure has one name)",
      ])
    })

    it("fails a lazy router, which it cannot read", () => {
      const appRouter = { links: lazy(async () => ({ default: { remove: procedure() } })) }

      expect(findings({ appRouter })).toEqual([
        "links: pass the root through unlazyRouter from @orpc/server first (the check reads a lazy router only once it is loaded)",
      ])
    })

    it("fails two keys that give the same MCP tool and action", () => {
      const appRouter = {
        admin: { links: { list: procedure() } },
        adminLinks: { list: procedure() },
      }

      expect(findings({ appRouter })).toEqual([
        "adminLinks.list: rename it, because admin_links_read with action list already runs admin.links.list (each MCP tool and action map to one router key)",
      ])
    })
  })

  describe("paths", () => {
    it.each([
      [
        "list",
        { method: "GET", path: "/apiKeys", operationId: "listApiKeys" },
        "apiKeys.list: rename /apiKeys to /api-keys (path segments are kebab-case)",
      ],
      [
        "get",
        { method: "GET", path: "/api-keys/{id}", operationId: "getApiKey" },
        "apiKeys.get: rename {id} to {apiKeyId}, or {apiKey} if it also takes a natural key (ids are named after their resource)",
      ],
      [
        "update",
        { method: "PUT", path: "/api-keys/{apiKeyId}", operationId: "updateApiKey" },
        "apiKeys.update: use PATCH instead of PUT (update maps to PATCH)",
      ],
      [
        "rotate",
        { method: "POST", path: "/api-keys/{apiKeyId}", operationId: "rotateApiKey" },
        "apiKeys.rotate: end the path with /rotate (an action is POST /<resources>/{<resource>Id}/<verb> or POST /<resources>/<verb>)",
      ],
      [
        "getOverview",
        { method: "GET", path: "/api-keys/overview", operationId: "getApiKeyOverview" },
        "apiKeys.getOverview: replace /api-keys/overview with a query parameter or an {id} below /api-keys (only a POST set action may put a static segment beside an {id})",
      ],
      [
        "list",
        { method: "GET", path: "/keys", operationId: "listApiKeys" },
        "apiKeys.list: put the path under /api-keys, or move the procedure to the router its path names (the path names the router's resource)",
      ],
      [
        "list",
        {
          method: "GET",
          path: "/workspaces/{workspaceId}/projects/{projectId}/sites/{siteId}/api-keys",
          operationId: "listApiKeys",
        },
        "apiKeys.list: shorten /workspaces/{workspaceId}/projects/{projectId}/sites/{siteId}/api-keys to two resources (paths go at most two resources deep below a tenant prefix)",
      ],
    ] as const)("fails apiKeys.%s with %o", (leaf, route, finding) => {
      const appRouter = { apiKeys: { [leaf]: procedure(route) } }

      expect(findings({ appRouter })).toEqual([finding])
    })

    it.each(["GET", "POST"] as const)("passes a %s search on a set", method => {
      const appRouter = {
        links: { search: procedure({ method, path: "/links/search", operationId: "searchLinks" }) },
      }

      expect(findings({ appRouter })).toEqual([])
    })
  })

  describe("exceptions", () => {
    it("pins a finding by router path", () => {
      const appRouter = { oauth: { decide: procedure() } }

      expect(
        findings(
          { appRouter },
          { exceptions: { oauth: "OAuth is a protocol", "oauth.decide": "Better Auth names it" } },
        ),
      ).toEqual([])
    })

    it("fails an exception that matches no finding", () => {
      const appRouter = { links: { list: procedure() } }

      expect(
        findings(
          { appRouter },
          { exceptions: { "links.list": "Kept for the SDK", "links.fetch": "Old name" } },
        ),
      ).toEqual([
        'links.list: remove the exception "Kept for the SDK" (the name now follows the convention)',
        'links.fetch: remove the exception "Old name" (no router has this path)',
      ])
    })
  })

  describe("output", () => {
    it("throws one line per finding", () => {
      const appRouter = { links: { remove: procedure(), fetch: procedure() } }

      expect(() => expectRouterNaming({ appRouter })).toThrow(
        [
          "2 API naming findings:",
          "links.remove: rename to links.delete (remove is replaced by delete)",
          "links.fetch: rename to links.get or links.list (fetch is replaced by get or list)",
        ].join("\n"),
      )
    })

    it("prints the findings without failing in report mode", () => {
      const appRouter = { links: { remove: procedure() } }

      expect(expectRouterNaming({ appRouter }, { report: true })).toHaveLength(1)
      expect(log).toHaveBeenCalledWith(
        "1 API naming finding:\nlinks.remove: rename to links.delete (remove is replaced by delete)",
      )
    })
  })
})
