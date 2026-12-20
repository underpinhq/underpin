import { describe, expect, it } from "bun:test"
import type { OpenAPI } from "@orpc/openapi"
import { OpenAPIHandler } from "@orpc/openapi/fetch"
import { os } from "@orpc/server"
import { z } from "zod"
import { createMcpEndpoint } from "~/index"
import {
  createOpenApiTools,
  type OpenApiTool,
  type OpenApiToolsOptions,
  type ToolExposure,
} from "~/openapi"
import { callMcp, expectAnnotationsStated, measureToolsList } from "~/testing"

const BASE_URL = "https://api.example.test/v1"
const REPLAY_HEADERS = { "Idempotent-Replayed": "true" }

const text = { type: "string" }
function path(name: string) {
  return { name, in: "path", required: true, schema: text }
}
function query(name: string) {
  return { name, in: "query", schema: { ...text, description: name } }
}
function body(properties: Record<string, unknown>, required: string[] = []) {
  return { requestBody: { content: { "application/json": { schema: { properties, required } } } } }
}
function operation(operationId: string, extra: Record<string, unknown> = {}) {
  // The router key `goals.create` gives the tag and the action of `createGoal`.
  const [tag = "", action = ""] = ROUTER_KEYS[operationId]?.split(".") ?? []
  return {
    operationId,
    tags: [tag],
    "x-action": action,
    summary: `${operationId} summary`,
    responses: { 200: { description: "OK" } },
    ...extra,
  }
}

const ROUTER_KEYS: Record<string, string> = {
  getCredential: "credential.get",
  listContacts: "contacts.list",
  listSites: "sites.list",
  createSite: "sites.create",
  getSite: "sites.get",
  updateSite: "sites.update",
  getPages: "stats.getPages",
  getRealtime: "stats.getRealtime",
  createGoal: "goals.create",
  getGoal: "goals.get",
  updateGoal: "goals.update",
  deleteGoal: "goals.delete",
  getValues: "stats.getValues",
  createTask: "tasks.create",
}

const site = [path("site")]
const goal = [path("site"), path("id")]

const DOCUMENT = {
  openapi: "3.1.0",
  info: { title: "Test", version: "1.0.0" },
  paths: {
    "/credential": { get: operation("getCredential") },
    "/sites": {
      get: operation("listSites", { description: "Lists sites. Walk it by passing a cursor." }),
      post: operation("createSite", {
        description: "Creates a site.",
        ...body({ name: text, domain: text, currency: { ...text, default: "USD" } }, ["domain"]),
      }),
    },
    "/sites/{site}": {
      get: operation("getSite", { parameters: site }),
      patch: operation("updateSite", {
        description: "Updates a site.",
        parameters: site,
        ...body({ name: text, model: text }),
      }),
    },
    "/sites/{site}/pages": {
      get: operation("getPages", { parameters: [...site, query("period"), query("filter")] }),
    },
    "/sites/{site}/realtime": { get: operation("getRealtime", { parameters: site }) },
    "/sites/{site}/goals": {
      post: operation("createGoal", {
        parameters: [...site, { name: "Idempotency-Key", in: "header", schema: text }],
        ...body(
          { name: text, match: text, steps: { type: "array" }, unit: { default: "visitor" } },
          ["name", "match"],
        ),
      }),
    },
    "/sites/{site}/goals/{id}": {
      get: operation("getGoal", { parameters: goal }),
      patch: operation("updateGoal", { parameters: goal, ...body({ name: text, match: text }) }),
      delete: operation("deleteGoal", { parameters: goal }),
    },
    "/sites/{site}/values/{dimension}": {
      get: operation("getValues", {
        parameters: [...site, path("dimension"), query("period"), query("filter"), query("limit")],
      }),
    },
  },
} as unknown as OpenAPI.Document

const EXPOSURE: Record<string, ToolExposure> = {
  getCredential: { hidden: "Names the credential, which an agent has no use for." },
  listSites: "tool",
  getSite: "tool",
  createSite: "tool",
  updateSite: "tool",
  getPages: "tool",
  getRealtime: "tool",
  createGoal: "tool",
  updateGoal: "tool",
  getGoal: { hidden: "Its list answers every field." },
  deleteGoal: "tool",
  getValues: "tool",
}

function answer(body: unknown = {}, init: ResponseInit = {}, respond?: (r: Request) => Response) {
  const requests: Request[] = []
  async function fetchApi(request: Request) {
    requests.push(request)
    return respond?.(request) ?? Response.json(body, init)
  }
  return { fetchApi, requests }
}

function createTools(overrides: Partial<OpenApiToolsOptions> = {}) {
  return createOpenApiTools({
    document: DOCUMENT,
    exposure: EXPOSURE,
    sharedParameters: ["period", "filter"],
    descriptionCuts: [" Walk it by passing a cursor."],
    fetchApi: answer().fetchApi,
    baseUrl: BASE_URL,
    token: "token",
    idempotency: { hash: (...parts) => parts.join("|").length.toString(16).padStart(64, "0") },
    ...overrides,
  })
}

function getTool(name: string, overrides: Partial<OpenApiToolsOptions> = {}): OpenApiTool {
  const tool = createTools(overrides).find(entry => entry.name === name)
  if (!tool) throw new Error(`No tool ${name}`)
  return tool
}

async function call(
  name: string,
  args: Record<string, unknown>,
  overrides: Partial<OpenApiToolsOptions> = {},
) {
  const result = await getTool(name, overrides).call(args, new AbortController().signal)
  return {
    result,
    texts: result.content.map(content => (content.type === "text" ? content.text : "")),
  }
}

const NEW_GOAL = { action: "create", site: "a.com", name: "A", match: "A" }

describe("createOpenApiTools", () => {
  it("makes a read and a write tool per tag, in order of appearance", () => {
    expect(createTools().map(tool => tool.name)).toEqual([
      "sites_read",
      "sites_write",
      "stats_read",
      "goals_write",
    ])
    expect(getTool("goals_write").inputSchema.properties).toMatchObject({
      action: { enum: ["create", "update", "delete"] },
    })
  })

  it("lists only the reads to a read-only caller", () => {
    expect(createTools({ readOnly: true }).map(tool => tool.name)).toEqual([
      "sites_read",
      "stats_read",
    ])
  })

  it("takes each route's input as optional fields, a shared parameter by schema alone", () => {
    const stats = getTool("stats_read")
    const properties = stats.inputSchema.properties as Record<string, { description?: string }>

    // Highseat's golden `tools/list` files fix the key order.
    expect(Object.keys(stats.inputSchema)).toEqual([
      "type",
      "properties",
      "required",
      "additionalProperties",
    ])
    expect(stats.inputSchema.required).toEqual(["action"])
    expect(Object.keys(properties)).toEqual([
      "action",
      "site",
      "period",
      "filter",
      "dimension",
      "limit",
    ])
    expect(properties.action as object).toEqual({
      type: "string",
      enum: ["get_pages", "get_realtime", "get_values"],
    })
    expect(properties.filter as object).toEqual(text)
    expect(properties.limit?.description).toBe("limit")
    expect(stats.findRoute({ action: "get_values" })).toEqual({
      operationId: "getValues",
      method: "GET",
      path: "/sites/{site}/values/{dimension}",
      pathParams: ["site", "dimension"],
      queryParams: ["period", "filter", "limit"],
      bodyParams: [],
    })
    expect(stats.findRoute({ action: "constructor" })).toBeUndefined()
  })

  it("leaves create defaults and the key header out of a write tool", () => {
    const properties = getTool("goals_write").inputSchema.properties as Record<string, object>
    expect(properties.unit).toEqual({})
    // The server sets the key itself.
    expect(properties["Idempotency-Key"]).toBeUndefined()
  })

  it("describes each action on one line with its required fields", () => {
    expect(getTool("sites_read").description).toBe(
      "- `list` requires no fields. Lists sites.\n- `get` requires `site`. getSite summary",
    )
    expect(getTool("sites_write").description).toBe(
      "- `create` requires `domain`. Creates a site.\n- `update` requires `site`. Updates a site.",
    )
    const cut = getTool("sites_read", { descriptionCuts: ["getSite summary"] })
    expect(cut.description).toEndWith("- `get` requires `site`.")
  })

  it("declares a write tool idempotent when its creates send a retry key", () => {
    expect(getTool("goals_write").annotations.idempotentHint).toBe(true)
    const unkeyed = getTool("goals_write", { idempotency: undefined })
    expect(unkeyed.annotations.idempotentHint).toBe(false)
  })

  it("refuses an exposed operation without one tag and an x-action", () => {
    const document = structuredClone(DOCUMENT)
    const listSites = document.paths?.["/sites"]?.get as Record<string, unknown>
    delete listSites["x-action"]
    expect(() => createTools({ document })).toThrow(
      "listSites needs one tag and an x-action to become an MCP action",
    )
  })
})

describe("path defaults", () => {
  const pathDefaults = { site: "a/b", period: "30d", name: "Signup" }

  it("keeps the path property optional for this connection only", () => {
    const document = structuredClone(DOCUMENT)
    const { description, inputSchema } = getTool("stats_read", { document, pathDefaults })
    expect(inputSchema.properties).toMatchObject({ site: { type: "string" } })
    expect(description).toContain("`get_values` requires `dimension`.")
    expect(document).toEqual(DOCUMENT)
    expect(getTool("stats_read", { document }).description).toContain(
      "`get_values` requires `site`, `dimension`.",
    )
  })

  it("keeps required query and body fields with matching names", () => {
    const document = {
      ...DOCUMENT,
      paths: {
        "/goals": {
          post: operation("createGoal", {
            parameters: [{ ...query("period"), required: true }],
            ...body({ name: text }, ["name"]),
          }),
        },
      },
    }
    const exposure: Record<string, ToolExposure> = { createGoal: "tool" }
    const tool = getTool("goals_write", { document, exposure, pathDefaults })
    expect(tool.description).toBe("- `create` requires `period`, `name`. createGoal summary")
  })

  it("fills only omitted path parameters on the selected route", async () => {
    const { fetchApi, requests } = answer()
    const options = { fetchApi, pathDefaults }
    await call("stats_read", { action: "get_pages" }, options)
    await call("sites_read", { action: "get", site: "other" }, options)
    await call("sites_read", { action: "list" }, options)
    await call("sites_write", { action: "create", domain: "a.com" }, options)
    expect(requests.map(request => request.url)).toEqual([
      `${BASE_URL}/sites/a%2Fb/pages`,
      `${BASE_URL}/sites/other`,
      `${BASE_URL}/sites`,
      `${BASE_URL}/sites`,
    ])
    expect(requests[3]?.method).toBe("POST")
    expect(await requests[3]?.json()).toEqual({ domain: "a.com" })
  })

  it("refuses an explicit empty value instead of the default", async () => {
    const { fetchApi, requests } = answer()
    const options = { fetchApi, pathDefaults }
    const refusals = await Promise.all(
      ["", null, true].map(site => call("sites_read", { action: "get", site }, options)),
    )
    expect(refusals.map(({ texts }) => texts[0])).toEqual(
      Array(3).fill(
        "BAD_REQUEST: site must be a string or a number, not empty, `.` or `..`.\n`get` requires no fields.",
      ),
    )
    expect(requests).toHaveLength(0)
  })
})

describe("a tool call", () => {
  it("refuses a . or .. path value, which would reach a shorter path", async () => {
    const { fetchApi, requests } = answer()
    const refusals = await Promise.all([
      call("goals_write", { action: "update", site: "a.com", id: "..", name: "A" }, { fetchApi }),
      call("goals_write", { action: "delete", site: ".", id: "g" }, { fetchApi }),
    ])
    expect(refusals.map(({ texts }) => texts[0]?.split("\n")[0])).toEqual([
      "BAD_REQUEST: id must be a string or a number, not empty, `.` or `..`.",
      "BAD_REQUEST: site must be a string or a number, not empty, `.` or `..`.",
    ])
    expect(requests).toHaveLength(0)
  })

  it("escapes a path value and leaves out an argument sent as null", async () => {
    const { fetchApi, requests } = answer()
    const args = { action: "get_values", site: "a/b", dimension: "os", period: null, limit: 5 }
    await call("stats_read", args, { fetchApi })
    expect(requests[0]?.url).toBe(`${BASE_URL}/sites/a%2Fb/values/os?limit=5`)
  })

  it("sends a GET of the route with the caller's token, and answers its body", async () => {
    const { fetchApi, requests } = answer({ data: [{ path: "/" }], nextCursor: null })
    const { result, texts } = await call(
      "stats_read",
      { action: "get_pages", site: "example.com", period: "30d", filter: ["country:is:DE", "a"] },
      { fetchApi },
    )

    expect(requests[0]?.method).toBe("GET")
    expect(requests[0]?.url).toBe(
      `${BASE_URL}/sites/example.com/pages?period=30d&filter=country%3Ais%3ADE&filter=a`,
    )
    expect(requests[0]?.headers.get("authorization")).toBe("Bearer token")
    expect(result.isError).toBeUndefined()
    expect(JSON.parse(texts[0] ?? "")).toEqual({ data: [{ path: "/" }], nextCursor: null })
  })

  it("answers a refusal with its code, its issues and when to retry", async () => {
    const { fetchApi } = answer(
      {
        error: {
          code: "RATE_LIMITED",
          message: "This key has used its hourly calls.",
          issues: [
            { path: ["filter", 1], message: "Unknown dimension" },
            { path: [], message: "Too many" },
          ],
        },
      },
      { status: 429, headers: { "retry-after": "120" } },
    )
    const { result, texts } = await call(
      "sites_read",
      { action: "get", site: "a.com" },
      { fetchApi },
    )

    expect(result.isError).toBe(true)
    expect(texts[0]).toBe(
      [
        "RATE_LIMITED: This key has used its hourly calls.",
        "- filter.1: Unknown dimension",
        "- input: Too many",
        "Retry after 120s.",
      ].join("\n"),
    )
  })

  it("preserves a top-level oRPC error and the retry delay", async () => {
    const { fetchApi } = answer(
      { defined: true, code: "TOO_MANY_REQUESTS", status: 429, message: "Try again later." },
      { status: 429, headers: { "retry-after": "30" } },
    )
    const { result, texts } = await call(
      "sites_read",
      { action: "get", site: "a.com" },
      { fetchApi },
    )
    expect(result.isError).toBe(true)
    expect(texts).toEqual(["TOO_MANY_REQUESTS: Try again later.\nRetry after 30s."])
  })

  it("answers a failure without an error body with the status text", async () => {
    const { fetchApi } = answer(
      undefined,
      {},
      () => new Response("oops", { status: 502, statusText: "Bad Gateway" }),
    )
    const { texts } = await call("sites_read", { action: "get", site: "a.com" }, { fetchApi })
    expect(texts[0]).toBe("INTERNAL_SERVER_ERROR: Bad Gateway")
  })

  it("refuses a call it cannot route before sending anything", async () => {
    const { fetchApi, requests } = answer()
    const refusals = await Promise.all([
      call("stats_read", { action: "constructor", site: "a.com" }, { fetchApi }),
      call("stats_read", { action: "get_pages" }, { fetchApi }),
      call("stats_read", { action: "get_realtime", site: "a.com", period: "30d" }, { fetchApi }),
    ])
    expect(refusals.map(({ result }) => result.isError)).toEqual([true, true, true])
    expect(requests).toHaveLength(0)
  })

  it("sends a create as a POST with its fields, and an Idempotency-Key", async () => {
    const { fetchApi, requests } = answer({ data: { id: "goal" } }, { status: 201 })
    await call("goals_write", NEW_GOAL, { fetchApi })

    const [request] = requests
    expect(request?.method).toBe("POST")
    expect(request?.url).toBe(`${BASE_URL}/sites/a.com/goals`)
    expect(request?.headers.get("content-type")).toBe("application/json")
    expect(request?.headers.get("idempotency-key")).toMatch(/^mcp:[0-9a-f]{64}$/)
    expect(await request?.json()).toEqual({ name: "A", match: "A" })
  })

  it("gives a repeat of a create the same key, in any argument order", async () => {
    const hashes: string[] = []
    const idempotency = {
      hash: (method: string, target: string, sent: string) => {
        hashes.push(`${method} ${target}\n${sent}`)
        return "0".repeat(64)
      },
    }
    const { fetchApi } = answer({ data: {} }, { status: 201 })
    const steps = [{ type: "page", match: "/" }]
    await call("goals_write", { ...NEW_GOAL, match: "B", steps }, { fetchApi, idempotency })
    await call(
      "goals_write",
      {
        steps: [{ match: "/", type: "page" }],
        match: "B",
        name: "A",
        site: "a.com",
        action: "create",
      },
      { fetchApi, idempotency },
    )

    expect(hashes[0]).toBe(
      'POST /v1/sites/a.com/goals\n{"match":"B","name":"A","steps":[{"match":"/","type":"page"}]}',
    )
    expect(hashes[1]).toBe(hashes[0])
  })

  it("keys concurrent retries by the resolved workspace, query and sorted body", async () => {
    const document = {
      ...DOCUMENT,
      paths: {
        "/workspaces/{workspaceId}/tasks": {
          post: operation("createTask", {
            parameters: [path("workspaceId"), query("tag")],
            ...body({ name: text, steps: { type: "array" } }),
          }),
        },
      },
    }
    const { fetchApi, requests } = answer()
    const tool = getTool("tasks_write", {
      document,
      exposure: { createTask: "tool" },
      fetchApi,
      pathDefaults: { workspaceId: "a/b" },
      idempotency: {},
    })
    const args = {
      action: "create",
      name: "Walk",
      steps: [{ z: 2, a: 1 }],
      tag: ["one two", "three"],
    }
    const signal = new AbortController().signal
    await Promise.all([
      tool.call(args, signal),
      tool.call(
        {
          action: "create",
          workspaceId: "a/b",
          tag: args.tag,
          steps: [{ a: 1, z: 2 }],
          name: "Walk",
        },
        signal,
      ),
    ])
    await tool.call({ ...args, workspaceId: "other" }, signal)
    await tool.call({ ...args, tag: ["three", "one two"] }, signal)
    await tool.call({ ...args, name: "Run" }, signal)
    const keys = requests.map(request => request.headers.get("Idempotency-Key"))
    expect(keys[0]).toBe("mcp:c8fe9de0aa3eb701e1557a33d0d62e44ea084227f261765ab15770ae7ee46109")
    expect(keys[1]).toBe(keys[0])
    expect(keys).not.toContain(null)
    expect(new Set(keys).size).toBe(4)
    expect(await requests[0]?.text()).toBe('{"name":"Walk","steps":[{"a":1,"z":2}]}')
  })

  it("leaves an unconfigured create unkeyed and refuses a caller's header", async () => {
    const { fetchApi, requests } = answer()
    await call("goals_write", NEW_GOAL, { fetchApi, idempotency: undefined })
    expect(requests[0]?.headers.has("Idempotency-Key")).toBe(false)
    const { result } = await call(
      "goals_write",
      { ...NEW_GOAL, "Idempotency-Key": "caller" },
      { fetchApi },
    )
    expect(result.isError).toBe(true)
    expect(requests).toHaveLength(1)
  })

  it("sends an update as a PATCH of the row, without a key", async () => {
    const { fetchApi, requests } = answer({ data: { id: "goal" } })
    const args = { action: "update", site: "a.com", id: "goal", name: "Renamed" }
    await call("goals_write", args, { fetchApi })

    expect(requests[0]?.method).toBe("PATCH")
    expect(requests[0]?.url).toBe(`${BASE_URL}/sites/a.com/goals/goal`)
    expect(requests[0]?.headers.get("idempotency-key")).toBeNull()
    expect(await requests[0]?.json()).toEqual({ name: "Renamed" })
  })

  it("sends a delete with no body, and answers its empty 204", async () => {
    const { fetchApi, requests } = answer(undefined, {}, () => new Response(null, { status: 204 }))
    const args = { action: "delete", site: "a.com", id: "g" }
    const { result, texts } = await call("goals_write", args, { fetchApi })

    expect(requests[0]?.method).toBe("DELETE")
    expect(requests[0]?.body).toBeNull()
    expect(result.isError).toBeUndefined()
    expect(texts).toEqual(["Done."])
  })

  it("names the existing row on a conflict", async () => {
    const { fetchApi } = answer(
      { error: { code: "GOAL_EXISTS", message: "This goal exists.", id: "goal_1" } },
      { status: 409 },
    )
    const { texts } = await call("goals_write", NEW_GOAL, { fetchApi })
    expect(texts[0]).toBe("GOAL_EXISTS: This goal exists.\nThe existing row's id is goal_1.")
  })

  it("tells the caller a replayed create wrote nothing", async () => {
    const { fetchApi, requests } = answer({ data: { id: "goal" } }, { headers: REPLAY_HEADERS })
    const { texts } = await call("goals_write", NEW_GOAL, {
      fetchApi,
      idempotency: { hash: () => "custom" },
    })
    expect(requests[0]?.headers.get("Idempotency-Key")).toBe("mcp:custom")
    expect(texts).toEqual([
      '{"data":{"id":"goal"}}',
      "An identical call in the last 24 hours wrote this row, so this call wrote nothing.",
    ])
  })

  it("tells a read or a write past its deadline what to do", async () => {
    async function hang(request: Request) {
      await new Promise(resolve => request.signal.addEventListener("abort", resolve))
      return Response.json({})
    }
    const write = await call("goals_write", NEW_GOAL, { fetchApi: hang, deadlineMs: 10 })
    const unkeyed = await call("goals_write", NEW_GOAL, {
      fetchApi: hang,
      deadlineMs: 10,
      idempotency: undefined,
    })
    const update = await call(
      "goals_write",
      { action: "update", site: "a.com", id: "g1", name: "B" },
      { fetchApi: hang, deadlineMs: 10, idempotency: undefined },
    )
    const read = await call(
      "sites_read",
      { action: "get", site: "a.com" },
      { fetchApi: hang, deadlineMs: 10 },
    )

    expect(write.texts[0]).toMatch(
      /^WRITE_TIMEOUT: This call ran past 0.01s.*Repeating the call is safe\.$/,
    )
    expect(update.texts[0]).toMatch(/Repeating the call is safe\.$/)
    expect(unkeyed.texts[0]).toMatch(/Read the row .* before you repeat the call\.$/)
    expect(read.texts[0]).toMatch(/^QUERY_TIMEOUT: This call ran past 0.01s and was stopped/)
  })
})

describe("an oRPC route behind the tools", () => {
  const where = z.array(z.object({ field: z.enum(["email", "tag"]), value: z.array(z.string()) }))
  const router = {
    contacts: {
      list: os
        .route({ method: "GET", path: "/contacts" })
        .input(z.object({ where }))
        .handler(({ input }) => input.where),
    },
  }
  const handler = new OpenAPIHandler(router)
  async function fetchApi(request: Request) {
    const { response } = await handler.handle(request, { prefix: "/v1" })
    return response ?? new Response(null, { status: 404 })
  }
  const options = {
    document: {
      ...DOCUMENT,
      paths: { "/contacts": { get: operation("listContacts", { parameters: [query("where")] }) } },
    } as unknown as OpenAPI.Document,
    exposure: { listContacts: "tool" } as const,
    fetchApi,
  }

  it("gets an array of objects in a query as oRPC's bracket form", async () => {
    const filter = [
      { field: "email", value: ["a@b.c", "d@e.f"] },
      { field: "tag", value: ["x"] },
    ]
    const { texts } = await call("contacts_read", { action: "list", where: filter }, options)
    expect(JSON.parse(texts[0] ?? "")).toEqual(filter)
  })

  it("lists each validation issue the route answers", async () => {
    const filter = [{ field: "name", value: ["x"] }]
    const { texts } = await call("contacts_read", { action: "list", where: filter }, options)
    expect(texts[0]).toBe(
      [
        "BAD_REQUEST: Input validation failed",
        '- where.0.field: Invalid option: expected one of "email"|"tag"',
        "`list` requires no fields.",
      ].join("\n"),
    )
  })
})

describe("the tools behind an endpoint", () => {
  interface Session {
    access: "read" | "write"
    fetchApi: OpenApiToolsOptions["fetchApi"]
  }
  const endpoint = createMcpEndpoint<Session>({
    info: { name: "Test", version: "1.0.0" },
    instructions: ({ access }) =>
      access === "write" ? "Read before you write." : "Every tool reads.",
    tools: ({ access, fetchApi }) => createTools({ readOnly: access !== "write", fetchApi }),
  })

  it("lists a caller's tools on both protocol versions, a read key without writes", async () => {
    const read = await measureToolsList(endpoint, { access: "read", fetchApi: answer().fetchApi })
    const write = await measureToolsList(endpoint, { access: "write", fetchApi: answer().fetchApi })

    expect(read.map(({ version, count }) => [version, count])).toEqual([
      ["2025-11-25", 2],
      ["2026-07-28", 2],
    ])
    expect(write.map(({ count }) => count)).toEqual([4, 4])
    for (const { bytes, tools } of [...read, ...write]) {
      expect(bytes).toBeGreaterThan(1000)
      expectAnnotationsStated(tools)
      expect(JSON.stringify(tools)).not.toContain("outputSchema")
    }
  })

  it("refuses a write tool called with a read key, before any API call", async () => {
    for (const version of ["2025-11-25", "2026-07-28"]) {
      const caller = answer()
      const params = { name: "goals_write", arguments: NEW_GOAL }
      const body = await callMcp(
        endpoint,
        { access: "read", fetchApi: caller.fetchApi },
        { version, method: "tools/call", params },
      )
      expect(body).toMatch(/goals_write/)
      expect(body).toMatch(/not found/i)
      expect(caller.requests).toHaveLength(0)
    }
  })

  it("passes a call's arguments to the route untouched, for the route to validate", async () => {
    const caller = answer(
      { error: { code: "BAD_REQUEST", message: "Bad", issues: [] } },
      { status: 400 },
    )
    const params = {
      name: "stats_read",
      arguments: { action: "get_values", site: 5, dimension: "x", limit: "many" },
    }
    const body = await callMcp(
      endpoint,
      { access: "read", fetchApi: caller.fetchApi },
      { version: "2026-07-28", method: "tools/call", params },
    )
    expect(caller.requests[0]?.url).toBe(`${BASE_URL}/sites/5/values/x?limit=many`)
    expect(JSON.parse(body).result.content[0].text).toBe(
      "BAD_REQUEST: Bad\n`get_values` requires `site`, `dimension`.",
    )
  })

  it("tells each caller its own instructions", async () => {
    async function readInstructions(access: Session["access"]) {
      const params = {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "t", version: "1" },
      }
      const body = await callMcp(
        endpoint,
        { access, fetchApi: answer().fetchApi },
        { version: "2025-11-25", method: "initialize", params },
      )
      return (JSON.parse(body) as { result: { instructions: string } }).result.instructions
    }
    expect(await readInstructions("read")).toBe("Every tool reads.")
    expect(await readInstructions("write")).toBe("Read before you write.")
  })
})
