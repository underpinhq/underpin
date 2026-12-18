import { expect, test } from "bun:test"
import { readdirSync } from "node:fs"
import { basename, join } from "node:path"
import manifest from "../package.json"

test("every component has its own export, at its name", () => {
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
    Object.entries(manifest.exports).filter(
      ([, conditions]) =>
        typeof conditions === "object" && conditions.default.startsWith("./src/components/"),
    ),
  )

  // Two tiers holding the same file name would collapse into one key.
  expect(Object.keys(expected)).toHaveLength(files.length)
  expect(actual).toEqual(expected)
})
