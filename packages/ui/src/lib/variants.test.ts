import { describe, expect, test } from "bun:test"
import { cn, variants } from "./variants"

describe("cn", () => {
  test("keeps a theme text size beside a text colour", () => {
    for (const size of ["text-2xs", "text-control", "text-copy", "text-figure"]) {
      expect(cn(size, "text-ink-muted")).toBe(`${size} text-ink-muted`)
    }
  })

  test("lets a later theme text size replace an earlier one", () => {
    expect(cn("text-control", "text-copy")).toBe("text-copy")
    expect(cn("text-xs", "text-2xs")).toBe("text-2xs")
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
})

test("both merge helpers replace shadows, including the old names, and keep the colour", () => {
  for (const shadow of [
    "shadow-resting",
    "shadow-card",
    "shadow-raised",
    "shadow-overlay",
    "shadow-well",
    "shadow-drawer",
  ]) {
    expect(cn(shadow, "shadow-none")).toBe("shadow-none")
    expect(variants({ base: shadow })({ className: "shadow-none" })).toBe("shadow-none")
  }
  expect(cn("shadow-resting", "shadow-modal", "shadow-black")).toBe("shadow-modal shadow-black")
  expect(cn("hover:shadow-card-hover", "hover:shadow-raised")).toBe("hover:shadow-raised")
})
