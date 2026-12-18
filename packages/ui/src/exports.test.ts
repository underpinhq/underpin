import { expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { basename, join } from "node:path"

const PACKAGE_DIR = join(import.meta.dir, "..")

test("every component has its own export, at its name", () => {
  const manifest = JSON.parse(readFileSync(join(PACKAGE_DIR, "package.json"), "utf8")) as {
    exports: Record<string, unknown>
  }
  const files = readdirSync(join(import.meta.dir, "components"), {
    recursive: true,
    encoding: "utf8",
  }).filter(file => /^\w+\/[\w-]+\.tsx$/.test(file))
  const expected = Object.fromEntries(
    files.map(file => {
      const target = `./src/components/${file}`
      return [`./${basename(file, ".tsx")}`, { types: target, default: target }]
    }),
  )
  const actual = Object.fromEntries(
    Object.entries(manifest.exports).filter(([, conditions]) =>
      JSON.stringify(conditions).includes("./src/components/"),
    ),
  )

  expect(Object.keys(expected)).toHaveLength(files.length)
  expect(actual).toEqual(expected)
})
