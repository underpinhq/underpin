import { describe, expect, test } from "bun:test"
import { getBarScale, isOutlined } from "./time-series-bars"

const POINT = { date: new Date("2026-03-03T00:00:00Z"), value: 0 }
const OPTIONS = { asBars: true, formatBarTick: String, plotAreaHeight: 200 }

describe("getBarScale", () => {
  test("a small refund takes two pixels without changing the amount or scale", () => {
    const refund = { ...POINT, bar: 800, outline: 1 }
    const scale = getBarScale([refund], OPTIONS)

    expect(scale.barTop).toBe(1000)
    expect(scale.getDrawnTop(refund)).toBe(810)
    expect(refund.outline).toBe(1)
    expect(scale.getDrawnTop({ ...refund, outline: 100 })).toBe(900)
    expect(scale.getDrawnTop({ ...refund, outline: 0 })).toBe(800)
  })

  test("a loss extends the grid below zero without stacking its refund again", () => {
    const loss = { ...POINT, bar: -30, outline: 500 }
    const scale = getBarScale([{ ...POINT, bar: 100 }, loss], OPTIONS)

    expect(isOutlined(loss)).toBe(false)
    expect(scale.getDrawnTop(loss)).toBe(0)
    expect(scale.stepsBelow).toBe(2)
    expect(scale.barTicks).toEqual([-50, -25, 0, 25, 50, 75, 100])
  })

  test("only paired bars share the comparison scale", () => {
    const data = [{ ...POINT, bar: 10, previous: -100 }]
    const paired = getBarScale(data, OPTIONS)
    expect(paired.barLow).toBe(-100)
    expect(paired.barTop).toBe(100)

    const overlay = getBarScale(data, { ...OPTIONS, asBars: false })
    expect(overlay.barLow).toBe(0)
    expect(overlay.barTop).toBe(20)
  })
})
