import { expect, it } from "bun:test"
import type { OpenAPI } from "@orpc/openapi"
import { OpenAPIHandler } from "@orpc/openapi/fetch"
import { os, traverseContractProcedures } from "@orpc/server"
import { z } from "zod"
import { groupActions, type ToolAction } from "~/actions"
import { createMcpEndpoint, type McpTool } from "~/index"
import { createOpenApiTools, listOperations } from "~/openapi"
import { collectOrpcTools, createOrpcTools, type OrpcToolMeta } from "~/orpc"
import { callMcp, measureToolsList } from "~/testing"

const base = os.$meta<{ mcp?: OrpcToolMeta }>({})
const linkId = z.object({ linkId: z.string() })
const newLink = z.object({ url: z.string(), title: z.string().optional() })
const newTag = z.object({ name: z.string() })

function read(path: `/${string}`, description: string) {
  return base.route({ method: "GET", path }).meta({ mcp: { description } })
}
function write(method: "POST" | "DELETE", path: `/${string}`, description: string) {
  return base.route({ method, path }).meta({ mcp: { description } })
}

const router = {
  links: {
    list: read("/links", "Lists links.").handler(() => [{ linkId: "l1" }]),
    get: read("/links/{linkId}", "Gets a link.")
      .input(linkId)
      .handler(({ input }) => input),
    create: write("POST", "/links", "Creates a link.")
      .input(newLink)
      .handler(({ input }) => input),
    delete: write("DELETE", "/links/{linkId}", "Deletes a link.")
      .input(linkId)
      .handler(() => null),
  },
  tags: {
    list: read("/tags", "Lists tags.").handler(() => []),
    create: write("POST", "/tags", "Creates a tag.")
      .input(newTag)
      .handler(({ input }) => input),
  },
}

// The document a product's spec generator writes for the router: one tag and an `x-action` each.
const paths: Record<string, Record<string, object>> = {}
traverseContractProcedures({ router, path: [] }, ({ contract, path: [tag = "", action = ""] }) => {
  const { route, inputSchema, meta } = contract["~orpc"]
  const schema = inputSchema && z.toJSONSchema(inputSchema as z.ZodObject, { io: "input" })
  const params = [...(route.path ?? "").matchAll(/\{(\w+)\}/g)].map(([, name]) => name)
  const operation = {
    operationId: `${tag}.${action}`,
    tags: [tag],
    "x-action": action,
    description: (meta as { mcp: OrpcToolMeta }).mcp.description,
    responses: { 200: { description: "OK" } },
  }
  paths[route.path ?? ""] = {
    ...paths[route.path ?? ""],
    [route.method?.toLowerCase() ?? ""]: params.length
      ? {
          ...operation,
          parameters: params.map(name => ({
            name,
            in: "path",
            required: true,
            schema: { type: "string" },
          })),
        }
      : {
          ...operation,
          ...(schema && { requestBody: { content: { "application/json": { schema } } } }),
        },
  }
})
const document = {
  openapi: "3.1.0",
  info: { title: "Test", version: "1" },
  paths,
} as OpenAPI.Document

const api = new OpenAPIHandler(router)
const BASE_URL = "https://api.example.test"

function serve(tools: () => McpTool[]) {
  return createMcpEndpoint<null>({
    info: { name: "Test", version: "1" },
    instructions: () => "",
    tools,
  })
}
const endpoints = {
  openapi: serve(() =>
    createOpenApiTools({
      document,
      exposure: Object.fromEntries(
        listOperations(document).map(({ operation }) => [operation.operationId, "tool" as const]),
      ),
      baseUrl: BASE_URL,
      token: "token",
      fetchApi: async request =>
        (await api.handle(request, { context: {} })).response ?? Response.error(),
    }),
  ),
  orpc: serve(() =>
    createOrpcTools({
      tools: collectOrpcTools(router),
      filter: () => true,
      user: null,
      context: () => ({}),
    }),
  ),
}

async function invoke(
  adapter: keyof typeof endpoints,
  name: string,
  args: Record<string, unknown>,
) {
  const params = { name, arguments: args }
  const body = await callMcp(endpoints[adapter], null, {
    version: "2026-07-28",
    method: "tools/call",
    params,
  })
  return JSON.parse(body).result as { isError?: boolean; content: { text: string }[] }
}

it("lists the same grouped tools through both adapters", async () => {
  const [[openapi], [orpc]] = await Promise.all([
    measureToolsList(endpoints.openapi, null),
    measureToolsList(endpoints.orpc, null),
  ])
  expect(openapi?.tools).toEqual(orpc?.tools ?? [])
  expect(orpc?.tools).toMatchObject([
    {
      name: "links_read",
      title: "Read links",
      description:
        "- `list` requires no fields. Lists links.\n- `get` requires `linkId`. Gets a link.",
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      inputSchema: {
        type: "object",
        properties: {
          action: { type: "string", enum: ["list", "get"] },
          linkId: { type: "string" },
        },
        required: ["action"],
        additionalProperties: false,
      },
    },
    {
      name: "links_write",
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: false,
      },
      inputSchema: { properties: { action: { enum: ["create", "delete"] } } },
    },
    { name: "tags_read" },
    { name: "tags_write", description: "- `create` requires `name`. Creates a tag." },
  ])
})

it("declares a tool idempotent when every action is, and open-world when any is", () => {
  function action(name: string, idempotentHint: boolean, extra: Partial<ToolAction> = {}) {
    async function call() {
      return { content: [] }
    }
    const fields = { namespace: "media", readOnly: false, description: "", properties: {} }
    return { ...fields, action: name, idempotentHint, required: [], call, ...extra }
  }
  const [mixed, fetching] = groupActions([
    action("update", true, { description: "Updates." }),
    action("create_upload", false),
    action("import", true, { namespace: "urls", openWorldHint: true }),
  ])
  expect(mixed?.annotations).toMatchObject({ idempotentHint: false, openWorldHint: false })
  expect(fetching?.annotations).toMatchObject({ idempotentHint: true, openWorldHint: true })
  expect(mixed?.description).toBe(
    "- `update` requires no fields. Updates.\n- `create_upload` requires no fields.",
  )
})

it("names the action's required fields when it refuses a call", async () => {
  const [unknown, read, missing, extra] = await Promise.all([
    invoke("orpc", "links_write", { action: "archive" }),
    invoke("orpc", "links_write", { action: "list" }),
    invoke("orpc", "links_write", { action: "create", title: "A" }),
    invoke("orpc", "links_write", { action: "delete", linkId: "l1", url: "x" }),
  ])
  const pick =
    "BAD_REQUEST: Pick an action:\n- `create` requires `url`.\n- `delete` requires `linkId`."
  expect([unknown, read].map(result => result.content[0]?.text)).toEqual([pick, pick])
  expect(missing.content[0]?.text).toBe("BAD_REQUEST: Missing `url`. `create` requires `url`.")
  expect(extra.content[0]?.text).toBe(
    "BAD_REQUEST: `delete` takes no `url`. `delete` requires `linkId`.",
  )
})

for (const adapter of ["openapi", "orpc"] as const) {
  it(`calls the action's operation, which validates its own schema, through ${adapter}`, async () => {
    const [created, got, invalid] = await Promise.all([
      invoke(adapter, "links_write", { action: "create", url: "https://a.test" }),
      invoke(adapter, "links_read", { action: "get", linkId: "l1" }),
      invoke(adapter, "links_write", { action: "create", url: 5 }),
    ])
    expect(JSON.parse(created.content[0]?.text ?? "")).toEqual({ url: "https://a.test" })
    expect(JSON.parse(got.content[0]?.text ?? "")).toEqual({ linkId: "l1" })
    expect(invalid.content[0]?.text).toMatch(/^BAD_REQUEST: [^]*\n`create` requires `url`\.$/)
  })
}
