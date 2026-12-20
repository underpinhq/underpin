import { expect, it } from "bun:test"
import { ORPCError, os } from "@orpc/server"
import { z } from "zod"
import { createMcpEndpoint } from "~/index"
import { collectOrpcTools, createOrpcTools, type OrpcToolMeta } from "~/orpc"
import { callMcp, measureToolsList } from "~/testing"

const base = os.$meta<{ mcp?: OrpcToolMeta }>({})
const read = base.route({ method: "GET" })
// Two root routers, one per audience, can mount the same action.
const guestTools = collectOrpcTools({
  hidden: base.handler(() => "hidden"),
  items: { get: read.meta({ mcp: { description: "Get an item." } }).handler(() => "guest") },
})
const memberTools = collectOrpcTools({
  items: {
    get: read.meta({ mcp: { description: "Get a private item." } }).handler(() => "member"),
    list: base
      .$context<{ version: string; signal: AbortSignal }>()
      .route({ method: "GET" })
      .meta({
        mcp: {
          description: "List items.",
          defaults: { limit: 5, notify: false, owner: (user: { id: string }) => user.id },
          omit: ["body"],
        },
      })
      .input(
        z.object({
          id: z.string(),
          limit: z.number(),
          owner: z.string().optional(),
          notify: z.boolean().default(true),
          date: z.coerce.date(),
        }),
      )
      .handler(({ input, context, signal }) => ({
        ...input,
        version: context.version,
        cancellable: signal === context.signal,
        body: "private",
        rows: [{ body: "private", url: "/item" }],
      })),
    fail: base
      .meta({ mcp: { description: "Fail." } })
      .input(z.object({ known: z.boolean() }))
      .handler(({ input }) => {
        if (input.known) throw new ORPCError("NOT_FOUND", { message: "Missing item." })
        throw new Error("private details")
      }),
  },
})
const tools = [...guestTools, ...memberTools]
const errors: Error[] = []
const endpoint = createMcpEndpoint<{ member: boolean; user: { id: string } | null }>({
  info: { name: "Test", version: "1" },
  instructions: () => "",
  tools: ({ member, user }) =>
    createOrpcTools({
      tools,
      user,
      filter: tool => (member ? memberTools : guestTools).includes(tool),
      context: server => ({
        signal: server.mcpReq.signal,
        version: server.http?.req?.headers.get("mcp-protocol-version"),
      }),
      transformResult: (key, value, server) =>
        key === "url" ? `${value}?${server.http?.req?.headers.get("mcp-name")}` : value,
      onError: error => errors.push(error),
    }),
})
const member = { member: true, user: { id: "ada" } }
const guest = { member: false, user: null }

it("names each procedure's tool and action by its router path, in router order", () => {
  expect(
    tools.map(tool => [tool.path.join("."), tool.namespace, tool.action, tool.readOnly]),
  ).toEqual([
    ["items.get", "items", "get", true],
    ["items.get", "items", "get", true],
    ["items.list", "items", "list", true],
    ["items.fail", "items", "fail", false],
  ])
  expect(tools[0]?.inputSchema).toEqual({})
  const schema = tools[2]?.inputSchema
  expect(schema).not.toHaveProperty("$schema")
  expect(schema).toMatchObject({
    required: ["id", "date"],
    properties: { notify: { default: false }, date: { type: "string", format: "date-time" } },
  })
})

it("takes a write's idempotency from its method or its meta, and an open world from its meta", () => {
  function write(method: "POST" | "PUT", mcp: Partial<OrpcToolMeta> = {}) {
    return base
      .route({ method })
      .meta({ mcp: { description: "Write.", ...mcp } })
      .handler(() => null)
  }
  const annotations = createOrpcTools({
    tools: collectOrpcTools({
      created: { create: write("POST"), set: write("PUT") },
      resolved: { resolve: write("POST", { idempotentHint: true }) },
      fetched: { refresh: write("PUT", { openWorldHint: true }) },
    }),
    filter: () => true,
    user: null,
    context: () => ({}),
  }).map(tool => [tool.name, tool.annotations.idempotentHint, tool.annotations.openWorldHint])
  expect(annotations).toEqual([
    ["created_write", false, false],
    ["resolved_write", true, false],
    ["fetched_write", true, true],
  ])
})

it("lists only the caller's registrations on both protocols", async () => {
  for (const session of [member, guest]) {
    for (const { tools, count, bytes } of await measureToolsList(endpoint, session)) {
      expect(count).toBe(session.member ? 2 : 1)
      expect(bytes).toBeLessThan(session.member ? 1800 : 600)
      expect(tools[0]).toMatchObject({
        name: "items_read",
        title: "Read items",
        annotations: { readOnlyHint: true },
        description: session.member
          ? "- `get` requires no fields. Get a private item.\n- `list` requires `id`, `date`. List items."
          : "- `get` requires no fields. Get an item.",
      })
    }
  }
})

for (const version of ["2025-11-25", "2026-07-28"]) {
  async function invoke(
    session: Parameters<typeof endpoint>[1],
    name: string,
    args: Record<string, unknown> = {},
  ) {
    const body = await callMcp(endpoint, session, {
      version,
      method: "tools/call",
      params: { name, arguments: args },
    })
    return JSON.parse(body)
  }

  it(`filters direct calls and binds defaults and links per request on ${version}`, async () => {
    const get = { action: "get" }
    expect((await invoke(guest, "items_read", get)).result.content[0].text).toBe('"guest"')
    expect((await invoke(member, "items_read", get)).result.content[0].text).toBe('"member"')
    const args = { action: "list", id: "1", date: "2026-01-01T00:00:00.000Z" }
    const [allowed, denied, overridden, anonymous] = await Promise.all([
      invoke(member, "items_read", args),
      invoke(guest, "items_read", args),
      invoke(member, "items_read", { ...args, owner: "bob", notify: true }),
      invoke({ member: true, user: null }, "items_read", args),
    ])
    expect(denied.result.isError).toBe(true)
    expect(JSON.parse(allowed.result.content[0].text)).toEqual({
      id: args.id,
      date: args.date,
      limit: 5,
      owner: "ada",
      notify: false,
      version,
      cancellable: true,
      rows: [{ url: "/item?items_read" }],
    })
    expect(JSON.parse(overridden.result.content[0].text)).toMatchObject({
      owner: "bob",
      notify: true,
    })
    expect(JSON.parse(anonymous.result.content[0].text)).not.toHaveProperty("owner")
  })

  it(`reports validation and procedure errors and hides unexpected failures on ${version}`, async () => {
    const invalid = await invoke(member, "items_read", { action: "list", id: 1, date: "2026" })
    expect(invalid.result.isError).toBe(true)
    expect(invalid.result.content[0].text).toMatch(/^BAD_REQUEST: .*\n- id: [^]*`list` requires/)
    const known = await invoke(member, "items_write", { action: "fail", known: true })
    expect(known.result.content[0].text).toBe("NOT_FOUND: Missing item.")
    const failed = await invoke(member, "items_write", { action: "fail", known: false })
    expect(failed.result.content[0].text).toBe(
      "INTERNAL_SERVER_ERROR: The tool failed. Try again later.",
    )
    expect(errors.at(-1)?.message).toBe("private details")
  })
}

it("keeps required inputs for guests when only users get a default", () => {
  const defaults = { owner: (user: { id: string }) => user.id, limit: 1 }
  const withOwner = collectOrpcTools({
    items: {
      get: read
        .meta({ mcp: { description: "Get.", defaults } })
        .input(z.object({ owner: z.string(), limit: z.number() }))
        .handler(({ input }) => input),
    },
  })
  function describe(user: object | null) {
    return createOrpcTools({ tools: withOwner, user, filter: () => true, context: () => ({}) })[0]
      ?.description
  }
  expect(describe(null)).toBe("- `get` requires `owner`. Get.")
  expect(describe(member.user)).toBe("- `get` requires no fields. Get.")
  expect(describe(null)).toBe("- `get` requires `owner`. Get.")
})
it("removes omitted fields before a transform can serialize the root", async () => {
  const endpoint = createMcpEndpoint({
    info: { name: "Test", version: "1" },
    instructions: () => "",
    tools: () =>
      createOrpcTools({
        tools,
        user: member.user,
        filter: tool => tool.action === "list",
        context: () => ({}),
        transformResult: (key, value) => (key === "" ? JSON.stringify(value) : value),
      }),
  })
  const body = await callMcp(endpoint, null, {
    version: "2026-07-28",
    method: "tools/call",
    params: { name: "items_read", arguments: { action: "list", id: "1", date: "2026-01-01" } },
  })
  const serialized = JSON.parse(body).result.content[0].text
  const result = JSON.parse(JSON.parse(serialized))
  expect(result).not.toHaveProperty("body")
  expect(result.rows).toEqual([{ url: "/item" }])
})
