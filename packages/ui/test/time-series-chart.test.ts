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
  test("an empty series is a plain 0–1", () => {
    expect(niceTicks(0)).toEqual([0, 1])
  })

  test("a series with no usable maximum is a plain 0–1", () => {
    expect(niceTicks(Number.NaN)).toEqual([0, 1])
  })

  test("a quiet series gets few lines, all whole numbers", () => {
    expect(niceTicks(1, { integer: true })).toEqual([0, 1])
    expect(niceTicks(2, { integer: true })).toEqual([0, 1, 2])
    expect(niceTicks(3, { integer: true })).toEqual([0, 1, 2, 3])
  })

  test("a scale the data would fill less than three quarters of is dropped for a shorter one", () => {
    // Three intervals would top out at 6, leaving a third of the plot empty
    expect(niceTicks(4, { integer: true })).toEqual([0, 2, 4])
  })

  test("a plain step wins over a denser axis on a finer one", () => {
    expect(niceTicks(100, { integer: true })).toEqual([0, 50, 100])
    expect(niceTicks(1200, { integer: true })).toEqual([0, 500, 1000, 1500])
  })

  test("a finer step is taken where no plain one fills the plot", () => {
    expect(niceTicks(7, { integer: true })).toEqual([0, 3, 6, 9])
    expect(niceTicks(22_000, { integer: true })).toEqual([0, 8000, 16_000, 24_000])
  })

  test("a whole-number series never gets a fractional step", () => {
    expect(niceTicks(5, { integer: true })).toEqual([0, 2, 4, 6])
    expect(niceTicks(47, { integer: true })).toEqual([0, 20, 40, 60])
  })

  test("a fractional series keeps exact ticks", () => {
    expect(niceTicks(0.3)).toEqual([0, 0.1, 0.2, 0.3])
  })

  test("no two ticks render the same label", () => {
    // Unlabelled, a two-cent series would take the 0.8 step its dollar labels collapse onto
    expect(niceTicks(2, { integer: true, format: money })).toEqual([0, 1, 2])
    expect(niceTicks(2, { integer: true, format: money }).map(money)).toEqual([
      "$0",
      "$0.01",
      "$0.02",
    ])
  })

  test("where every scale repeats a label, the sparsest wins", () => {
    // Sub-second, so each tick floors to "0s" whatever the step: show two, not four
    expect(niceTicks(0.4, { format: seconds })).toEqual([0, 0.5])
  })

  test("an explicit interval count is honoured, for an axis aligned to another's grid", () => {
    expect(niceTicks(274, { integer: true, counts: [2] })).toEqual([0, 150, 300])
  })
})
