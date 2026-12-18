import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { cn, variants } from "./variants"

describe("browser bundles", () => {
  for (const [name, expected] of Object.entries({
    "cn, variants": ["tailwind-variants"],
    MERGE_CONFIG: [],
  })) {
    test(`bundling { ${name} } includes only the required merge packages`, async () => {
      const entry = join(import.meta.dir, "consumer.ts")
      const { metafile } = await Bun.build({
        entrypoints: [entry],
        files: { [entry]: `export { ${name} } from "./variants"` },
        target: "browser",
        metafile: true,
      })
      if (!metafile) throw new Error("Missing browser bundle metadata")

      const inputs = Object.values(metafile.outputs).flatMap(output =>
        Object.entries(output.inputs),
      )
      const packages = ["cn", "tailwind-variants"].filter(dependency =>
        inputs.some(
          ([path, { bytesInOutput }]) =>
            bytesInOutput > 0 && path.includes(`node_modules/${dependency}/`),
        ),
      )
      expect(packages).toEqual(expected)
    })
  }
})

describe("cn", () => {
  test("ignores a zero count and merges conditional classes", () => {
    expect(cn(0)).toBe("")
    expect(cn(0n)).toBe("")
    expect(cn("p-2", [false, null, { "p-4": true, hidden: false }])).toBe("p-4")
  })

  test("keeps a theme text size beside a text colour", () => {
    for (const size of ["text-2xs", "text-control", "text-copy", "text-figure"]) {
      expect(cn(size, "text-ink-muted")).toBe(`${size} text-ink-muted`)
    }
  })

  test("lets a later theme text size replace an earlier one", () => {
    expect(cn("text-control", "text-copy")).toBe("text-copy")
    expect(cn("text-xs", "text-2xs")).toBe("text-2xs")
  })

  test("lets a later height replace the control height", () => {
    expect(cn("h-control", "h-7")).toBe("h-7")
    expect(cn("min-h-control", "min-h-0")).toBe("min-h-0")
  })
})

describe("variants", () => {
  test("keeps a theme text size beside a variant's colour", () => {
    const label = variants({
      base: "text-control",
      variants: { tone: { muted: "text-ink-muted" } },
    })
    expect(label({ tone: "muted" })).toBe("text-control text-ink-muted")
  })

  test("lets a caller's text size replace the base one", () => {
    const field = variants({ base: "text-control text-ink" })
    expect(field({ className: "text-copy" })).toBe("text-ink text-copy")
  })

  test("accepts a custom text size for a single recipe", () => {
    const title = variants(
      { base: "text-title" },
      { twMergeConfig: { extend: { theme: { text: ["title"] } } } },
    )
    expect(title({ className: "text-ink" })).toBe("text-title text-ink")
  })

  test("honours explicit merge options", () => {
    const label = { base: "text-copy" }
    const props = { className: "text-control" }
    expect(variants(label, { twMerge: true })(props)).toBe("text-control")
    expect(variants(label, { twMerge: false })(props)).toBe("text-copy text-control")
    expect(variants(label, { twMerge: classes => classes.toUpperCase() })(props)).toBe(
      "TEXT-COPY TEXT-CONTROL",
    )
  })
})

test("both helpers change the font family and weight independently", () => {
  const base = "font-display font-medium"
  const label = variants({ base })
  expect(cn(base, "font-[Inter]")).toBe("font-medium font-[Inter]")
  expect(label({ className: "font-[Inter]" })).toBe("font-medium font-[Inter]")
  expect(cn(base, "font-[700]")).toBe("font-display font-[700]")
  expect(label({ className: "font-[700]" })).toBe("font-display font-[700]")
})

test("both merge helpers replace shadows, including the old names, and keep the colour", () => {
  for (const shadow of [
    "shadow-resting",
    "shadow-card",
    "shadow-raised",
    "shadow-overlay",
    "shadow-well",
    "shadow-drawer",
    "shadow-control",
    "shadow-card-hover",
    "shadow-tooltip",
    "shadow-popup",
    "shadow-modal",
  ]) {
    expect(cn(shadow, "shadow-none")).toBe("shadow-none")
    expect(variants({ base: shadow })({ className: "shadow-none" })).toBe("shadow-none")
  }
  expect(cn("shadow-resting", "shadow-modal", "shadow-black")).toBe("shadow-modal shadow-black")
  expect(cn("hover:shadow-card-hover", "hover:shadow-raised")).toBe("hover:shadow-raised")
})
