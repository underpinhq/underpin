import { existsSync } from "node:fs"
import { join } from "node:path"
import type { KnipConfiguration } from "knip"

type WorkspaceConfig = NonNullable<KnipConfiguration["workspaces"]>[string]

export interface KnipPresetOptions extends KnipConfiguration {
  /** Check for unused exports, types, enum members and duplicate exports. Defaults to true. */
  exports?: boolean
  /** Report unused entry point exports in internal workspaces such as `packages/core`. */
  internalPackages?: string[]
  /** Project root. Defaults to the current directory. */
  cwd?: string
}

const EXPORT_RULES = ["exports", "types", "nsExports", "nsTypes", "enumMembers", "duplicates"]

const UNDERPIN_CONFIG = "underpin.config.ts"

/**
 * Configure Knip for a Bun monorepo. Explicit rules and workspace settings
 * take precedence over preset defaults. Other Knip options pass through unchanged.
 */
export function defineKnipConfig(options: KnipPresetOptions = {}): KnipConfiguration {
  const { exports = true, internalPackages = [], cwd = process.cwd(), ...config } = options
  const workspaces: Record<string, WorkspaceConfig> = { ...config.workspaces }

  for (const directory of internalPackages) {
    workspaces[directory] = { includeEntryExports: true, ...workspaces[directory] }
  }

  // Underpin loads this file by name, so Knip needs an explicit entry.
  // Setting `entry` replaces Knip's default `index` and `src/index` patterns.
  if (existsSync(join(cwd, UNDERPIN_CONFIG))) {
    const root = workspaces["."] ?? {}
    const entry = [root.entry ?? []].flat()

    if (!entry.includes(UNDERPIN_CONFIG)) {
      workspaces["."] = { ...root, entry: [...entry, UNDERPIN_CONFIG] }
    }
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
