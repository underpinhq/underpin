import { countStepsBelow, extendTicksBelow, niceTicks, type TimeSeriesPoint } from "./time-series"

const MIN_OUTLINE_HEIGHT = 2

// Negative bars already show the loss. Stacking the refund would count it twice.
export function isOutlined(point: TimeSeriesPoint) {
  return (point.outline ?? 0) > 0 && (point.bar ?? 0) >= 0
}

function getStackTop(point: TimeSeriesPoint, minOutline = 0) {
  if (!isOutlined(point)) return Math.max(point.bar ?? 0, 0)
  return (point.bar ?? 0) + Math.max(point.outline ?? 0, minOutline)
}

interface BarScaleOptions {
  asBars: boolean
  formatBarTick: (value: number) => string
  plotAreaHeight: number
}

export function getBarScale(
  data: TimeSeriesPoint[],
  { asBars, formatBarTick, plotAreaHeight }: BarScaleOptions,
) {
  // Double the overlay scale to keep bars below the line. Extend both axes by whole intervals for
  // negative bars so their grids stay aligned.
  const previousBars = asBars ? data.flatMap(point => point.previous ?? []) : []
  const barTops = [...data.map(point => getStackTop(point)), ...previousBars]
  const barMax = Math.max(...barTops, 0)
  const barMin = Math.min(...data.map(point => point.bar ?? 0), ...previousBars, 0)
  const barReach = Math.max(barMax, -barMin)
  const barScale = niceTicks(asBars ? barReach : barReach * 2, {
    integer: [...barTops, barMin].every(Number.isInteger),
    format: formatBarTick,
  })
  const stepsBelow = countStepsBelow(barScale, barMin)
  const barTicks = extendTicksBelow(barScale, stepsBelow)
  const barLow = barTicks[0] ?? 0
  const barTop = barTicks[barTicks.length - 1] ?? 1
  // Keep small refunds visible without changing the amount in the tooltip.
  const minOutline = (MIN_OUTLINE_HEIGHT * (barTop - barLow)) / plotAreaHeight
  function getDrawnTop(point: TimeSeriesPoint) {
    return getStackTop(point, minOutline)
  }

  return { barTicks, barLow, barTop, stepsBelow, getDrawnTop }
}
