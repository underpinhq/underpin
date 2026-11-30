import type { KnipConfiguration } from "knip"

type WorkspaceConfig = NonNullable<KnipConfiguration["workspaces"]>[string]

export interface KnipPresetOptions extends KnipConfiguration {
  /**
   * Reports unused exports, types, enum members and duplicate exports. Defaults to true.
   * Turn it off to check only dependencies and files.
   */
  exports?: boolean
  /**
   * Workspace directories, such as "packages/core", whose package.json `exports` are not a
   * public API: an export nothing in the repository imports is dead there.
   */
  internalPackages?: string[]
}

const EXPORT_RULES = ["exports", "types", "nsExports", "nsTypes", "enumMembers", "duplicates"]

/**
 * Builds a Knip config for a Bun workspace monorepo. Knip reads the workspaces from the root
 * package.json, so the preset only adds what differs from its defaults. Every other Knip
 * option passes through, and per-workspace options merge with the internal packages.
 */
export function defineKnipConfig(options: KnipPresetOptions = {}): KnipConfiguration {
  const { exports = true, internalPackages = [], ...config } = options
  const workspaces: Record<string, WorkspaceConfig> = { ...config.workspaces }

  for (const directory of internalPackages) {
    workspaces[directory] = { includeEntryExports: true, ...workspaces[directory] }
  }

  const rules = exports
    ? config.rules
    : { ...Object.fromEntries(EXPORT_RULES.map(rule => [rule, "off"])), ...config.rules }

  return {
    ...config,
    ...(Object.keys(workspaces).length > 0 && { workspaces }),
    ...(rules && { rules }),
  }
}
