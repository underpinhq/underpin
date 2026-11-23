import { describe, expect, test } from "bun:test"
import { figureColumn, labelColumn } from "./table-columns"

describe("figureColumn", () => {
  test("grows past its floor to fit the widest cell", () => {
    expect(figureColumn("5rem")).toBe("minmax(5rem,max-content)")
  })
})

describe("labelColumn", () => {
  test("fits its content up to the cap", () => {
    expect(labelColumn("9rem")).toBe("fit-content(9rem)")
  })

  test("caps at 12rem by default", () => {
    expect(labelColumn()).toBe("fit-content(12rem)")
  })
})
