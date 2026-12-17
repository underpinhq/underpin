import { describe, expect, it } from "bun:test"
import type { OpenAPI } from "@orpc/openapi"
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
  return {
    operationId,
    summary: `${operationId} summary`,
    responses: { 200: { description: "OK" } },
    ...extra,
  }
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
  createSite: { save: "saveSite" },
  updateSite: { save: "saveSite" },
  getPages: { report: "pages" },
  getRealtime: { report: "realtime" },
  createGoal: { save: "saveGoal" },
  updateGoal: { save: "saveGoal" },
  getGoal: { hidden: "Its list answers every field." },
  deleteGoal: "tool",
  getValues: "tool",
}

const REPORTS = {
  name: "getStats",
  title: "Get a report",
  description: "One report: pages or realtime.",
  parameters: { site: text, period: text, filter: text },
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
    reports: REPORTS,
    sharedParameters: ["period", "filter"],
    descriptionCuts: [" Walk it by passing a cursor."],
    fetchApi: answer().fetchApi,
    baseUrl: BASE_URL,
    token: "token",
    idempotency: {
      hash: (...parts) => parts.join("|").length.toString(16).padStart(64, "0"),
      onReplay: async () => {},
    },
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

describe("createOpenApiTools", () => {
  it("makes the report tool first, a tool per exposed operation and one per save", () => {
    expect(createTools().map(tool => tool.name)).toEqual([
      "getStats",
      "listSites",
      "getSite",
      "deleteGoal",
      "getValues",
      "saveSite",
      "saveGoal",
    ])
  })

  it("lists only the reads to a read-only caller", () => {
    expect(createTools({ readOnly: true }).map(tool => tool.name)).toEqual([
      "getStats",
      "listSites",
      "getSite",
      "getValues",
    ])
  })

  it("states every hint, with a save and a delete as destructive writes", () => {
    const tools = createTools()
    expectAnnotationsStated(tools)
    for (const name of ["saveGoal", "deleteGoal"]) {
      const { annotations } = tools.find(tool => tool.name === name) ?? {}
      expect(annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true })
    }
    expect(tools[0]?.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false })
  })

  it("takes the route's description and input, a shared parameter by schema alone", () => {
    const values = getTool("getValues")
    const properties = values.inputSchema.properties as Record<string, { description?: string }>

    expect(values.description).toBe("getValues summary")
    expect(values.inputSchema.required).toEqual(["site", "dimension"])
    // Highseat's golden `tools/list` files fix the key order.
    expect(Object.keys(values.inputSchema)).toEqual([
      "type",
      "properties",
      "required",
      "additionalProperties",
    ])
    expect(properties.filter as object).toEqual(text)
    expect(properties.limit?.description).toBe("limit")
    expect(values.findRoute({})).toEqual({
      operationId: "getValues",
      method: "GET",
      path: "/sites/{site}/values/{dimension}",
      pathParams: ["site", "dimension"],
      queryParams: ["period", "filter", "limit"],
      bodyParams: [],
    })
  })

  it("cuts the given text from a description", () => {
    expect(getTool("listSites").description).toBe("Lists sites.")
  })

  it("routes the report tool by `report`, which it requires with the shared path", () => {
    const stats = getTool("getStats")
    expect(stats.findRoute({ report: "pages" })?.path).toBe("/sites/{site}/pages")
    expect(stats.findRoute({ report: "constructor" })).toBeUndefined()
    expect(stats.inputSchema.required).toEqual(["site", "report"])
    expect(stats.inputSchema.properties).toMatchObject({ report: { enum: ["pages", "realtime"] } })
  })

  it("routes a save by the id it carries, and takes both routes' fields", () => {
    const save = getTool("saveGoal")
    const properties = save.inputSchema.properties as Record<string, Record<string, unknown>>

    expect(save.findRoute({ site: "a.com" })?.operationId).toBe("createGoal")
    expect(save.findRoute({ site: "a.com", id: null })?.operationId).toBe("createGoal")
    expect(save.findRoute({ site: "a.com", id: "g" })?.operationId).toBe("updateGoal")
    // An empty id must fail validation to avoid creating a duplicate.
    expect(save.findRoute({ site: "a.com", id: "" })?.operationId).toBe("updateGoal")
    expect(save.inputSchema.required).toEqual(["site"])
    expect(Object.keys(properties).toSorted()).toEqual([
      "id",
      "match",
      "name",
      "site",
      "steps",
      "unit",
    ])
    // The server sets the key itself.
    expect(properties["Idempotency-Key"]).toBeUndefined()
  })

  it("states what a create needs and defaults, since `required` cannot", () => {
    const save = getTool("saveGoal")
    const properties = save.inputSchema.properties as Record<string, Record<string, unknown>>

    expect(save.title).toBe("createGoal summary, or update one")
    expect(save.description).toContain("With `id` it updates that row")
    expect(save.description).toContain("needs `name`, `match`.")
    expect(save.description).toContain('A new row\'s `unit` is "visitor" unless sent.')
    expect(save.description).toContain("Only a create takes `steps`, `unit`.")
    expect(properties.unit?.default).toBeUndefined()
  })

  it("makes `site` the target of saveSite, and names the fields one route takes", () => {
    const save = getTool("saveSite")
    expect(save.inputSchema.required).toBeUndefined()
    expect(save.findRoute({ domain: "a.com" })?.operationId).toBe("createSite")
    expect(save.findRoute({ site: "a.com" })?.operationId).toBe("updateSite")
    expect(save.description).toContain("With `site` it updates")
    expect(save.description).toContain("Only an update takes `model`.")
  })

  it("refuses a save without both of its operations", () => {
    const exposure = { ...EXPOSURE, updateGoal: "tool" as const }
    expect(() => createTools({ exposure })).toThrow("saveGoal needs a POST and a PATCH operation")
  })
})

describe("path defaults", () => {
  const pathDefaults = { site: "a/b", period: "30d", name: "Signup" }

  it("keeps the path property optional for this connection only", () => {
    const document = structuredClone(DOCUMENT)
    const expected = { getValues: ["dimension"], getStats: ["report"], saveGoal: undefined }
    for (const [name, required] of Object.entries(expected)) {
      const { inputSchema } = getTool(name, { document, pathDefaults })
      expect(inputSchema.properties).toMatchObject({ site: { type: "string" } })
      expect(inputSchema.required).toEqual(required)
    }
    expect(document).toEqual(DOCUMENT)
    expect(getTool("getSite", { document }).inputSchema.required).toEqual(["site"])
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
    const tool = getTool("createGoal", { document, exposure, pathDefaults })
    expect(tool.inputSchema.required).toEqual(["period", "name"])
  })

  it("fills only omitted path parameters on the selected route", async () => {
    const { fetchApi, requests } = answer()
    const options = { fetchApi, pathDefaults }
    await call("getStats", { report: "pages" }, options)
    await call("getSite", { site: "other" }, options)
    await call("listSites", {}, options)
    await call("saveSite", { domain: "a.com" }, options)
    expect(requests.map(request => request.url)).toEqual([
      `${BASE_URL}/sites/a%2Fb/pages`,
      `${BASE_URL}/sites/other`,
      `${BASE_URL}/sites`,
      `${BASE_URL}/sites`,
    ])
    expect(requests[3]?.method).toBe("POST")
    expect(await requests[3]?.json()).toEqual({ domain: "a.com" })
  })

  it("leaves explicit invalid values to the usual checks", async () => {
    const { fetchApi, requests } = answer()
    const options = { fetchApi, pathDefaults }
    const { texts } = await call("getSite", { site: "" }, options)
    expect(texts).toEqual(["BAD_REQUEST: Missing site."])
    await call("getSite", { site: null }, options)
    expect(requests.map(request => request.url)).toEqual([`${BASE_URL}/sites/`])
  })
})

describe("a tool call", () => {
  it("escapes a path value and leaves out an argument sent as null", async () => {
    const { fetchApi, requests } = answer()
    await call("getValues", { site: "a/b", dimension: "os", period: null, limit: 5 }, { fetchApi })
    expect(requests[0]?.url).toBe(`${BASE_URL}/sites/a%2Fb/values/os?limit=5`)
  })

  it("sends a GET of the route with the caller's token, and answers its body", async () => {
    const { fetchApi, requests } = answer({ data: [{ path: "/" }], nextCursor: null })
    const { result, texts } = await call(
      "getStats",
      { site: "example.com", report: "pages", period: "30d", filter: ["country:is:DE", "a"] },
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
    const { result, texts } = await call("getSite", { site: "a.com" }, { fetchApi })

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
    const { result, texts } = await call("getSite", { site: "a.com" }, { fetchApi })
    expect(result.isError).toBe(true)
    expect(texts).toEqual(["TOO_MANY_REQUESTS: Try again later.\nRetry after 30s."])
  })

  it("answers a failure without an error body with the status text", async () => {
    const { fetchApi } = answer(
      undefined,
      {},
      () => new Response("oops", { status: 502, statusText: "Bad Gateway" }),
    )
    const { texts } = await call("getSite", { site: "a.com" }, { fetchApi })
    expect(texts[0]).toBe("INTERNAL_SERVER_ERROR: Bad Gateway")
  })

  it("refuses a call it cannot route before sending anything", async () => {
    const { fetchApi, requests } = answer()
    const refusals = await Promise.all([
      call("getStats", { report: "pages" }, { fetchApi }),
      call("getStats", { site: "a.com", report: "constructor" }, { fetchApi }),
      call("getStats", { site: "a.com", report: "realtime", period: "30d" }, { fetchApi }),
      call("saveGoal", { site: "a.com", name: "A", position: 2 }, { fetchApi }),
    ])

    expect(refusals.map(({ texts }) => texts[0])).toEqual([
      "BAD_REQUEST: Missing site.",
      "BAD_REQUEST: Pick a report: pages, realtime.",
      "BAD_REQUEST: realtime takes no period.",
      "BAD_REQUEST: createGoal takes no position.",
    ])
    expect(requests).toHaveLength(0)
  })

  it("sends a create as a POST with its fields, and an Idempotency-Key", async () => {
    const { fetchApi, requests } = answer({ data: { id: "goal" } }, { status: 201 })
    await call("saveGoal", { site: "a.com", name: "Signup", match: "Signup" }, { fetchApi })

    const [request] = requests
    expect(request?.method).toBe("POST")
    expect(request?.url).toBe(`${BASE_URL}/sites/a.com/goals`)
    expect(request?.headers.get("content-type")).toBe("application/json")
    expect(request?.headers.get("idempotency-key")).toMatch(/^mcp:[0-9a-f]{64}$/)
    expect(await request?.json()).toEqual({ name: "Signup", match: "Signup" })
  })

  it("gives a repeat of a create the same key, in any argument order", async () => {
    const hashes: string[] = []
    const idempotency = {
      hash: (method: string, target: string, sent: string) => {
        hashes.push(`${method} ${target}\n${sent}`)
        return "0".repeat(64)
      },
      onReplay: async () => {},
    }
    const { fetchApi } = answer({ data: {} }, { status: 201 })
    const steps = [{ type: "page", match: "/" }]
    await call(
      "saveGoal",
      { site: "a.com", name: "A", match: "B", steps },
      { fetchApi, idempotency },
    )
    await call(
      "saveGoal",
      { steps: [{ match: "/", type: "page" }], match: "B", name: "A", site: "a.com" },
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
    const tool = getTool("createTask", {
      document,
      exposure: { createTask: "tool" },
      fetchApi,
      pathDefaults: { workspaceId: "a/b" },
      idempotency: {},
    })
    const args = { name: "Walk", steps: [{ z: 2, a: 1 }], tag: ["one two", "three"] }
    const signal = new AbortController().signal
    await Promise.all([
      tool.call(args, signal),
      tool.call(
        { workspaceId: "a/b", tag: args.tag, steps: [{ a: 1, z: 2 }], name: "Walk" },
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
    const args = { site: "a.com", name: "A" }
    await call("saveGoal", args, { fetchApi, idempotency: undefined })
    expect(requests[0]?.headers.has("Idempotency-Key")).toBe(false)
    const { result } = await call(
      "saveGoal",
      { ...args, "Idempotency-Key": "caller" },
      { fetchApi },
    )
    expect(result.isError).toBe(true)
    expect(requests).toHaveLength(1)
  })

  it("sends an update as a PATCH of the row, without a key", async () => {
    const { fetchApi, requests } = answer({ data: { id: "goal" } })
    await call("saveGoal", { site: "a.com", id: "goal", name: "Renamed" }, { fetchApi })

    expect(requests[0]?.method).toBe("PATCH")
    expect(requests[0]?.url).toBe(`${BASE_URL}/sites/a.com/goals/goal`)
    expect(requests[0]?.headers.get("idempotency-key")).toBeNull()
    expect(await requests[0]?.json()).toEqual({ name: "Renamed" })
  })

  it("sends a delete with no body, and answers its empty 204", async () => {
    const { fetchApi, requests } = answer(undefined, {}, () => new Response(null, { status: 204 }))
    const { result, texts } = await call("deleteGoal", { site: "a.com", id: "g" }, { fetchApi })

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
    const { texts } = await call("saveGoal", { site: "a.com", name: "A" }, { fetchApi })
    expect(texts[0]).toBe("GOAL_EXISTS: This goal exists.\nThe existing row's id is goal_1.")
  })

  it("trusts the write route on replay regardless of where it returns the id", async () => {
    for (const row of [{ id: "goal" }, { data: { id: "goal" } }]) {
      const { fetchApi, requests } = answer(row, { headers: REPLAY_HEADERS })
      const { texts } = await call(
        "saveGoal",
        { site: "a.com", name: "A" },
        { fetchApi, idempotency: { hash: () => "custom" } },
      )
      expect(requests.map(request => request.method)).toEqual(["POST"])
      expect(requests[0]?.headers.get("Idempotency-Key")).toBe("mcp:custom")
      expect(texts).toEqual([
        JSON.stringify(row),
        "An identical call in the last 24 hours wrote this row, so this call wrote nothing.",
      ])
    }
  })

  it("keeps a legacy replay when the document has no read route", async () => {
    const document = structuredClone(DOCUMENT)
    delete document.paths?.["/sites/{site}/goals/{id}"]?.get
    const { fetchApi, requests } = answer({ data: { id: "goal" } }, { headers: REPLAY_HEADERS })
    const { texts } = await call("saveGoal", { site: "a.com", name: "A" }, { document, fetchApi })
    expect(requests.map(request => request.method)).toEqual(["POST"])
    expect(texts[1]).toContain("wrote nothing")
  })

  it.each(["POST", "GET"])(
    "stops a legacy replay when the %s returns after the deadline",
    async late => {
      const methods: string[] = []
      async function fetchApi(request: Request) {
        methods.push(request.method)
        if (request.method === late && !request.signal.aborted) {
          await new Promise(resolve => request.signal.addEventListener("abort", resolve))
        }
        if (request.method === "GET") return new Response(null, { status: 404 })
        return Response.json({ data: { id: "goal" } }, { headers: REPLAY_HEADERS })
      }
      let released = false
      const idempotency = {
        hash: () => "key",
        onReplay: async () => {
          released = true
        },
      }
      const { texts } = await call(
        "saveGoal",
        { site: "a.com", name: "A" },
        { fetchApi, idempotency, deadlineMs: 10 },
      )
      expect(texts[0]).toMatch(/^WRITE_TIMEOUT:/)
      expect(methods).toEqual(late === "POST" ? ["POST"] : ["POST", "GET"])
      expect(released).toBe(false)
    },
  )

  it("reads a replayed row back, and keeps the replay unless the read says 404", async () => {
    for (const status of [200, 401, 403, 429, 500]) {
      const released: string[] = []
      const { fetchApi, requests } = answer(undefined, {}, request =>
        request.method === "GET"
          ? Response.json({}, { status })
          : Response.json({ data: { id: "goal" } }, { status: 201, headers: REPLAY_HEADERS }),
      )
      const idempotency = {
        hash: () => "f".repeat(64),
        onReplay: async (key: string) => void released.push(key),
      }
      const { texts } = await call(
        "saveGoal",
        { name: "A" },
        { fetchApi, idempotency, pathDefaults: { site: "a.com" } },
      )

      expect(requests.map(request => request.method)).toEqual(["POST", "GET"])
      expect(requests[1]?.url).toBe(`${BASE_URL}/sites/a.com/goals/goal`)
      expect(requests[1]?.headers.get("authorization")).toBe("Bearer token")
      expect(texts[1]).toContain("wrote nothing")
      expect(released).toEqual([])
    }
  })

  it("releases a replay whose row is gone, and creates the row again", async () => {
    let posts = 0
    const released: [string, string][] = []
    const { fetchApi, requests } = answer(undefined, {}, request => {
      if (request.method === "GET") return Response.json({}, { status: 404 })
      posts += 1
      const headers = posts === 1 ? REPLAY_HEADERS : undefined
      return Response.json({ data: { id: `goal_${posts}` } }, { status: 201, headers })
    })
    const idempotency = {
      hash: () => "a".repeat(64),
      onReplay: async (key: string, stored: string) => void released.push([key, stored]),
    }
    const { texts } = await call(
      "saveGoal",
      { site: "a.com", name: "A" },
      { fetchApi, idempotency },
    )

    expect(requests.map(request => request.method)).toEqual(["POST", "GET", "POST"])
    expect(requests[2]?.headers.get("Idempotency-Key")).toBe(
      requests[0]?.headers.get("Idempotency-Key"),
    )
    expect(released).toEqual([[`mcp:${"a".repeat(64)}`, '{"data":{"id":"goal_1"}}']])
    expect(texts).toEqual(['{"data":{"id":"goal_2"}}'])
  })

  it("tells a read or a write past its deadline what to do", async () => {
    const { fetchApi } = answer(undefined, {}, () => {
      throw new Error("unreachable")
    })
    async function hang(request: Request) {
      await new Promise(resolve => request.signal.addEventListener("abort", resolve))
      return fetchApi(request)
    }
    const write = await call(
      "saveGoal",
      { site: "a.com", name: "A" },
      { fetchApi: hang, deadlineMs: 10 },
    )
    const read = await call("getSite", { site: "a.com" }, { fetchApi: hang, deadlineMs: 10 })

    expect(write.texts[0]).toMatch(
      /^WRITE_TIMEOUT: This call ran past 0.01s.*Repeating the call is safe\.$/,
    )
    expect(read.texts[0]).toMatch(/^QUERY_TIMEOUT: This call ran past 0.01s and was stopped/)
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
      ["2025-11-25", 4],
      ["2026-07-28", 4],
    ])
    expect(write.map(({ count }) => count)).toEqual([7, 7])
    for (const { bytes, tools } of [...read, ...write]) {
      expect(bytes).toBeGreaterThan(1000)
      expectAnnotationsStated(tools)
      expect(JSON.stringify(tools)).not.toContain("outputSchema")
    }
  })

  it("refuses a write tool called with a read key, before any API call", async () => {
    for (const version of ["2025-11-25", "2026-07-28"]) {
      const caller = answer()
      const params = { name: "saveGoal", arguments: { site: "a.com", name: "A", match: "A" } }
      const body = await callMcp(
        endpoint,
        { access: "read", fetchApi: caller.fetchApi },
        { version, method: "tools/call", params },
      )
      expect(body).toMatch(/saveGoal/)
      expect(body).toMatch(/not found/i)
      expect(caller.requests).toHaveLength(0)
    }
  })

  it("passes a call's arguments to the route untouched, for the route to validate", async () => {
    const caller = answer(
      { error: { code: "BAD_REQUEST", message: "Bad", issues: [] } },
      { status: 400 },
    )
    const params = { name: "getValues", arguments: { site: 5, dimension: ["x"] } }
    const body = await callMcp(
      endpoint,
      { access: "read", fetchApi: caller.fetchApi },
      { version: "2026-07-28", method: "tools/call", params },
    )
    expect(caller.requests[0]?.url).toBe(`${BASE_URL}/sites/5/values/`)
    expect(body).toContain("BAD_REQUEST: Bad")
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
