import { formatToolError, type McpTool, type ToolAnnotations } from "./index"

/** One operation, before it joins its namespace's `_read` or `_write` tool. */
export interface ToolAction {
  /** The router namespace, such as `links` or `apiKeys`. */
  namespace: string
  /** The router leaf, such as `create` or `getSetup`. */
  leaf: string
  readOnly: boolean
  description: string
  properties: Record<string, unknown>
  required: string[]
  call: McpTool["call"]
}

// Reads and writes assume retries have no extra effect and tools stay within the API.
const READ: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}
const WRITE: ToolAnnotations = { ...READ, readOnlyHint: false, destructiveHint: true }

/** `getSetup` and `Share links` become `get_setup` and `share_links`. */
export function toSnakeCase(name: string): string {
  return name.replaceAll(/(?<=[a-z\d])(?=[A-Z])|[\s-]+/g, "_").toLowerCase()
}

export function toolName({
  namespace,
  readOnly,
}: Pick<ToolAction, "namespace" | "readOnly">): string {
  return `${toSnakeCase(namespace)}_${readOnly ? "read" : "write"}`
}

export function omit(object: unknown, key: string): unknown {
  if (!object || typeof object !== "object") return object
  return Object.fromEntries(Object.entries(object).filter(([name]) => name !== key))
}

function formatFields(names: string[]) {
  return names.map(name => `\`${name}\``).join(", ")
}

function requirement(name: string, { required }: ToolAction) {
  return `\`${name}\` requires ${required.length > 0 ? formatFields(required) : "no fields"}.`
}

function createTool(name: string, actions: ToolAction[]): McpTool {
  const readOnly = actions[0]?.readOnly ?? true
  const byName = new Map<string, ToolAction>()
  const properties: Record<string, unknown> = {}
  for (const action of actions) {
    const key = toSnakeCase(action.leaf)
    if (byName.has(key)) throw new Error(`${name} has two \`${key}\` actions`)
    if (Object.hasOwn(action.properties, "action")) {
      throw new Error(`${name}'s \`${key}\` takes a field named action, which picks the action`)
    }
    byName.set(key, action)
    for (const [field, schema] of Object.entries(action.properties)) {
      // A create's default would read as the value an update writes.
      properties[field] ??= readOnly ? schema : omit(schema, "default")
    }
  }
  const choices = [...byName]

  return {
    name,
    title: `${readOnly ? "Read" : "Change"} ${name.replace(/_(read|write)$/, "").replaceAll("_", " ")}`,
    description: choices
      .map(([key, { description, required }]) => {
        const needs = required.length > 0 ? ` Requires ${formatFields(required)}.` : ""
        return `- \`${key}\`: ${description}${needs}`
      })
      .join("\n"),
    annotations: readOnly ? READ : WRITE,
    // Claude rejects a union at the top of a tool's input, so each action's fields are optional.
    inputSchema: {
      type: "object",
      properties: { action: { type: "string", enum: choices.map(([key]) => key) }, ...properties },
      required: ["action"],
      additionalProperties: false,
    },
    async call({ action: key, ...args }, signal, server) {
      const action = typeof key === "string" ? byName.get(key) : undefined
      if (!action) {
        const lines = choices.map(([choice, entry]) => `- ${requirement(choice, entry)}`)
        return formatToolError("BAD_REQUEST", `Pick an action:\n${lines.join("\n")}`)
      }
      const needs = requirement(String(key), action)
      const given = Object.keys(args).filter(field => (args[field] ?? null) !== null)
      const missing = action.required.filter(field => !given.includes(field))
      if (missing.length > 0) {
        return formatToolError("BAD_REQUEST", `Missing ${formatFields(missing)}. ${needs}`)
      }
      // An operation could silently ignore an unknown filter and answer as if it applied.
      const extra = given.filter(field => !Object.hasOwn(action.properties, field))
      if (extra.length > 0) {
        return formatToolError(
          "BAD_REQUEST",
          `\`${key}\` takes no ${formatFields(extra)}. ${needs}`,
        )
      }
      const result = await action.call(args, signal, server)
      const [first, ...rest] = result.content
      if (!result.isError || first?.type !== "text" || !first.text.startsWith("BAD_REQUEST:")) {
        return result
      }
      return { ...result, content: [{ ...first, text: `${first.text}\n${needs}` }, ...rest] }
    },
  }
}

/** Joins actions into one `_read` and one `_write` tool per namespace, in order of appearance. */
export function groupActions(actions: ToolAction[]): McpTool[] {
  const groups = new Map<string, ToolAction[]>()
  for (const action of actions) {
    // Reserve both names on first sight, so a namespace lists its read tool first.
    for (const readOnly of [true, false]) {
      const name = toolName({ ...action, readOnly })
      if (!groups.has(name)) groups.set(name, [])
    }
    groups.get(toolName(action))?.push(action)
  }
  return [...groups].flatMap(([name, list]) => (list.length > 0 ? [createTool(name, list)] : []))
}
