import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { registerDom, render } from "../test-dom"

registerDom()

type Variant = "primary" | "secondary" | "soft" | "ghost"

const VARIANTS: Variant[] = ["primary", "secondary", "soft", "ghost"]

/** The classes a rendered button carries, one per entry. */
async function getClasses(variant: Variant, tone: "neutral" | "danger" = "neutral") {
  const { Button } = await import("./button")
  const view = await render(
    <Button variant={variant} tone={tone}>
      Save
    </Button>,
  )
  const button = document.querySelector("button")
  if (!button) throw new Error("No button rendered")
  const classes = button.className.split(" ")
  await view.unmount()
  return classes
}

describe("Button", () => {
  test("every variant answers a press with a fill, in a group as well as alone", async () => {
    for (const variant of VARIANTS) {
      for (const tone of ["neutral", "danger"] as const) {
        const fills = (await getClasses(variant, tone)).filter(name =>
          name.startsWith("ui-pressed:bg-"),
        )
        expect({ variant, tone, fills: fills.length }).toEqual({ variant, tone, fills: 1 })
      }
    }
  })

  test("a press outranks a hover: the same specificity, later in the output", () => {
    const styles = readFileSync(join(import.meta.dir, "..", "styles.css"), "utf8")
    // `hover:not-disabled:not-aria-disabled:` is a class, `:hover` and two `:not()`s. A single
    // `:not(:disabled, [aria-disabled])` would count once, and the hover fill would win.
    expect(styles).toContain(
      '@custom-variant ui-pressed (&:active:not(:disabled):not([aria-disabled="true"]));',
    )
  })

  test("a disabled button takes no hover look, natively disabled or not", async () => {
    for (const variant of VARIANTS) {
      for (const tone of ["neutral", "danger"] as const) {
        const hovers = (await getClasses(variant, tone)).filter(
          name => name.startsWith("hover:") && name !== "hover:z-10",
        )
        expect(hovers.length).toBeGreaterThan(0)
        for (const name of hovers) {
          expect(name).toContain(":not-disabled:not-aria-disabled:")
        }
      }
    }
  })

  test("a disabled button fades its content, never its box, and a pending one keeps its colour", async () => {
    for (const variant of VARIANTS) {
      const classes = await getClasses(variant)
      const disabled = classes.filter(name => /(^|:)disabled:/.test(name))
      expect(disabled).toContain(
        variant === "primary"
          ? "not-data-pending:disabled:text-ink-muted"
          : "not-data-pending:disabled:*:opacity-50",
      )
      expect(disabled.every(name => name.startsWith("not-data-pending:"))).toBe(true)
      const fades = classes.filter(name => name.includes("opacity"))
      expect(fades.every(name => name.includes(":*:opacity-"))).toBe(true)
    }
  })
})
