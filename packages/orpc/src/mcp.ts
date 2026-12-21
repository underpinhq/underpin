export interface McpToolName {
  /** The router namespace in snake_case, such as `admin_links`. */
  namespace: string
  /** The grouped tool, such as `admin_links_read` or `admin_links_write`. */
  tool: string
  /** The router leaf in snake_case, such as `get_setup`. */
  action: string
}

/** Splits camelCase and keeps an acronym together: `getDNSRecords` gives `get`, `DNS`, `Records`. */
export function splitWords(name: string): string[] {
  return name.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z0-9]+/g) ?? []
}

function toSnakeCase(words: string[]) {
  return words.map(word => word.toLowerCase()).join("_")
}

/** The MCP tool and action of a router path: `admin.links.list` is `admin_links_read` with `list`. */
export function toMcpToolName(path: readonly string[], readOnly: boolean): McpToolName {
  const namespace = toSnakeCase(path.slice(0, -1).flatMap(splitWords))
  return {
    namespace,
    tool: `${namespace}_${readOnly ? "read" : "write"}`,
    action: toSnakeCase(splitWords(path.at(-1) ?? "")),
  }
}
