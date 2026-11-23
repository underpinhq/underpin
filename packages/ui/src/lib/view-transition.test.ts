import { describe, expect, test } from "bun:test"
import { DESKTOP_WIDTH, PHONE_WIDTH, registerDom, resize } from "../test-dom"

registerDom()

describe("getAreaRailTypes", () => {
  test("enters an area from a page outside every area, or from another area", async () => {
    const { getAreaRailTypes } = await import("./view-transition")
    await resize(DESKTOP_WIDTH)

    expect(getAreaRailTypes(undefined, "settings")).toEqual(["area-enter"])
    expect(getAreaRailTypes("settings", "admin")).toEqual(["area-enter"])
  })

  test("leaves an area for a page outside every area", async () => {
    const { getAreaRailTypes } = await import("./view-transition")
    await resize(DESKTOP_WIDTH)

    expect(getAreaRailTypes("admin", undefined)).toEqual(["area-leave"])
  })

  test("is false inside one area and outside every area, so the rail holds still", async () => {
    const { getAreaRailTypes } = await import("./view-transition")
    await resize(DESKTOP_WIDTH)

    expect(getAreaRailTypes("settings", "settings")).toBe(false)
    expect(getAreaRailTypes(undefined, undefined)).toBe(false)
  })

  test("is false under lg, where the rail is hidden", async () => {
    const { getAreaRailTypes } = await import("./view-transition")
    await resize(PHONE_WIDTH)

    expect(getAreaRailTypes(undefined, "settings")).toBe(false)
    expect(getAreaRailTypes("settings", undefined)).toBe(false)
  })
})
