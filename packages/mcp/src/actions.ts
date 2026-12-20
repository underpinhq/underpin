import { formatToolError, type McpTool } from "./index"

/** One operation, before it joins its namespace's `_read` or `_write` tool. */
export interface ToolAction {
  /** The router namespace in snake_case, such as `links` or `admin_links`. */
  namespace: string
  /** The router leaf in snake_case, such as `get_setup`. */
  action: string
  readOnly: boolean
  /** Whether repeating the call has no further effect. */
  idempotentHint: boolean
  /** Whether the call reaches outside the product, such as by fetching a URL. */
  openWorldHint?: boolean
  description: string
  properties: Record<string, unknown>
  required: string[]
  call: McpTool["call"]
}

/** HTTP defines these methods as idempotent. A `POST` is idempotent only when the API deduplicates it. */
export function isIdempotentMethod(method = ""): boolean {
  return ["GET", "PUT", "PATCH", "DELETE"].includes(method.toUpperCase())
}

/** Splits words as `@underpin/orpc`'s naming check does: `getDNSRecords` gives `get_dns_records`. */
export function toSnakeCase(name: string): string {
  const words = name.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z0-9]+/g) ?? []
  return words.map(word => word.toLowerCase()).join("_")
}

export function toolName({
  namespace,
  readOnly,
}: Pick<ToolAction, "namespace" | "readOnly">): string {
  return `${namespace}_${readOnly ? "read" : "write"}`
}

export function omit(object: unknown, key: string): unknown {
  if (!object || typeof object !== "object") return object
  return Object.fromEntries(Object.entries(object).filter(([name]) => name !== key))
}

function formatFields(names: string[]) {
  return names.map(name => `\`${name}\``).join(", ")
}

function requirement({ action, required }: ToolAction) {
  return `\`${action}\` requires ${required.length > 0 ? formatFields(required) : "no fields"}.`
}

function createTool(namespace: string, readOnly: boolean, actions: ToolAction[]): McpTool {
  const name = toolName({ namespace, readOnly })
  const byName = new Map<string, ToolAction>()
  const properties: Record<string, unknown> = {}
  for (const entry of actions) {
    if (byName.has(entry.action)) throw new Error(`${name} has two \`${entry.action}\` actions`)
    if (Object.hasOwn(entry.properties, "action")) {
      throw new Error(`${name}'s \`${entry.action}\` takes a field named action`)
    }
    byName.set(entry.action, entry)
    for (const [field, schema] of Object.entries(entry.properties)) {
      // A create's default would read as the value an update writes.
      properties[field] ??= readOnly ? schema : omit(schema, "default")
    }
  }

  return {
    name,
    title: `${readOnly ? "Read" : "Change"} ${namespace.replaceAll("_", " ")}`,
    description: actions
      .map(entry => `- ${[requirement(entry), entry.description].filter(Boolean).join(" ")}`)
      .join("\n"),
    annotations: {
      readOnlyHint: readOnly,
      destructiveHint: !readOnly,
      // A client may repeat an idempotent call without asking, so one exception covers the tool.
      idempotentHint: actions.every(entry => entry.idempotentHint),
      openWorldHint: actions.some(entry => entry.openWorldHint),
    },
    // Claude rejects a union at the top of a tool's input, so each action's fields are optional.
    inputSchema: {
      type: "object",
      properties: { action: { type: "string", enum: [...byName.keys()] }, ...properties },
      required: ["action"],
      additionalProperties: false,
    },
    async call({ action: key, ...args }, signal, server) {
      const entry = typeof key === "string" ? byName.get(key) : undefined
      if (!entry) {
        const lines = actions.map(choice => `- ${requirement(choice)}`)
        return formatToolError("BAD_REQUEST", `Pick an action:\n${lines.join("\n")}`)
      }
      const given = Object.keys(args).filter(field => (args[field] ?? null) !== null)
      const missing = entry.required.filter(field => !given.includes(field))
      // An operation could silently ignore an unknown filter and answer as if it applied.
      const extra = given.filter(field => !Object.hasOwn(entry.properties, field))
      if (missing.length > 0) {
        return formatToolError(
          "BAD_REQUEST",
          `Missing ${formatFields(missing)}. ${requirement(entry)}`,
        )
      }
      if (extra.length > 0) {
        const takes = `\`${entry.action}\` takes no ${formatFields(extra)}.`
        return formatToolError("BAD_REQUEST", `${takes} ${requirement(entry)}`)
      }

      const result = await entry.call(args, signal, server)
      const [first, ...rest] = result.content
      if (!result.isError || first?.type !== "text" || !first.text.startsWith("BAD_REQUEST:")) {
        return result
      }
      return {
        ...result,
        content: [{ ...first, text: `${first.text}\n${requirement(entry)}` }, ...rest],
      }
    },
  }
}

/** Joins actions into one `_read` and one `_write` tool per namespace, in order of appearance. */
export function groupActions(actions: ToolAction[]): McpTool[] {
  return [...Map.groupBy(actions, entry => entry.namespace)].flatMap(([namespace, list]) =>
    [true, false].flatMap(readOnly => {
      const group = list.filter(entry => entry.readOnly === readOnly)
      return group.length > 0 ? [createTool(namespace, readOnly, group)] : []
    }),
  )
}
