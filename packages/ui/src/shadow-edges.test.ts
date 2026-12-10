import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { Glob } from "bun"

// An edge is a `border`, so no class in the library draws one with a box-shadow: neither a
// `ring-*` utility nor an arbitrary shadow with a spread.
const SOURCE = import.meta.dir
const RING = /(^|[\s"'`:])(ring-\d|ring-\[|shadow-\[0_0_0_)/m

test("no class draws an edge with a box-shadow", () => {
  const files = [...new Glob("**/*.{ts,tsx}").scanSync({ cwd: SOURCE })]

  expect(files.length).toBeGreaterThan(100)
  expect(files.filter(file => RING.test(readFileSync(join(SOURCE, file), "utf8")))).toEqual([])
})
