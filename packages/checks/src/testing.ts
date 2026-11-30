import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

export interface Fixture {
  root: string
  cleanup(): void
}

/**
 * Writes the files into a new temporary git repository and stages them, since the
 * `git grep` checks read only tracked files.
 */
export function createFixture(files: Record<string, string>): Fixture {
  const root = mkdtempSync(join(tmpdir(), "underpin-checks-"))

  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }

  Bun.spawnSync(["git", "init", "-q"], { cwd: root })
  Bun.spawnSync(["git", "add", "-A"], { cwd: root })

  return {
    root,
    cleanup() {
      rmSync(root, { recursive: true, force: true })
    },
  }
}
