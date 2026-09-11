import { describe, expect, test } from "bun:test"
import { niceTicks } from "../src/components/time-series-chart"

/** A money axis over a series carried in minor units, as the dashboard formats it */
function money(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value / 100)
}

/** A duration axis, which reads whole seconds whatever the value carries */
function seconds(value: number) {
  return `${Math.floor(value)}s`
}

describe("niceTicks", () => {
  test("an empty series is a plain 0–4", () => {
    expect(niceTicks(0)).toEqual([0, 1, 2, 3, 4])
  })

  test("a series with no usable maximum is a plain 0–4", () => {
    expect(niceTicks(Number.NaN)).toEqual([0, 1, 2, 3, 4])
  })

  test("every series gets the same number of lines, whatever its scale", () => {
    for (const max of [1, 7, 440, 4800, 22_000]) {
      expect(niceTicks(max, { integer: true })).toHaveLength(5)
    }
  })

  test("a quiet series keeps whole numbers", () => {
    expect(niceTicks(1, { integer: true })).toEqual([0, 1, 2, 3, 4])
    expect(niceTicks(3, { integer: true })).toEqual([0, 1, 2, 3, 4])
  })

  test("a plain step wins where the data fills the scale it makes", () => {
    expect(niceTicks(100, { integer: true })).toEqual([0, 25, 50, 75, 100])
    expect(niceTicks(1800, { integer: true })).toEqual([0, 500, 1000, 1500, 2000])
  })

  test("a finer step is taken where a plain one leaves the plot a quarter empty", () => {
    // A step of 125 would top out at 500, leaving a tenth of the plot empty
    expect(niceTicks(440, { integer: true })).toEqual([0, 120, 240, 360, 480])
    expect(niceTicks(22_000, { integer: true })).toEqual([0, 6000, 12_000, 18_000, 24_000])
  })

  test("a whole-number series never gets a fractional step", () => {
    // The 1.5 step that fits 5 best is out; the whole 2 stands, empty top quarter and all
    expect(niceTicks(5)).toEqual([0, 1.5, 3, 4.5, 6])
    expect(niceTicks(5, { integer: true })).toEqual([0, 2, 4, 6, 8])
  })

  test("a fractional series keeps exact ticks", () => {
    expect(niceTicks(0.4)).toEqual([0, 0.1, 0.2, 0.3, 0.4])
  })

  test("no two ticks render the same label", () => {
    // Unlabelled, a four-cent series would take the 1.2 step its dollar labels collapse onto
    expect(niceTicks(4, { integer: true, format: money })).toEqual([0, 1, 2, 3, 4])
    expect(niceTicks(4, { integer: true, format: money }).map(money)).toEqual([
      "$0",
      "$0.01",
      "$0.02",
      "$0.03",
      "$0.04",
    ])
  })

  test("where every step repeats a label, the plain one stands", () => {
    // Sub-second, so each tick floors to "0s" whatever the step; nothing to choose between them
    expect(niceTicks(0.4, { format: seconds })).toEqual([0, 0.1, 0.2, 0.3, 0.4])
  })
})
