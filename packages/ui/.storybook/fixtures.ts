import { DAY_MS } from "@underpin/utils"
import type { TimeSeriesPoint } from "../src/components/composites/time-series-chart"
import { dateFormat, numberFormat } from "../src/lib/intl"

/**
 * Fixed records for stories, so every run renders the same rows and figures. A story never
 * reads the clock, a random number or the network.
 */

/** The day every story runs on, set by the preview's `beforeEach`: a Tuesday at noon UTC. */
export const FIXED_DATE = new Date("2026-03-03T12:00:00Z")

export interface Site {
  id: string
  name: string
  domain: string
  plan: "Free" | "Pro" | "Team"
  visitors: number
  archived?: boolean
}

/** The site a story about one site is about: a confirmation, a settings form, a snippet. */
export const NORTHWIND: Site = {
  id: "site_2",
  name: "Northwind",
  domain: "northwind.io",
  plan: "Pro",
  visitors: 92_874,
}

export const SITES: Site[] = [
  { id: "site_1", name: "Acme", domain: "acme.com", plan: "Team", visitors: 184_210 },
  NORTHWIND,
  { id: "site_3", name: "Globex", domain: "globex.dev", plan: "Pro", visitors: 41_502 },
  { id: "site_4", name: "Initech", domain: "initech.co", plan: "Free", visitors: 8_315 },
  { id: "site_5", name: "Umbrella", domain: "umbrella.app", plan: "Team", visitors: 63_090 },
  { id: "site_6", name: "Hooli", domain: "hooli.xyz", plan: "Free", visitors: 2_147 },
  { id: "site_7", name: "Soylent", domain: "soylent.net", plan: "Pro", visitors: 17_788 },
  {
    id: "site_8",
    name: "Vandelay",
    domain: "vandelay.org",
    plan: "Free",
    visitors: 506,
    archived: true,
  },
]

/** Figures in one fixed locale, so a story reads the same on every machine. */
export function formatNumber(value: number) {
  return numberFormat("en-US").format(value)
}

export function formatPercent(value: number) {
  return numberFormat("en-US", { style: "percent" }).format(value)
}

/** A compact figure for a chart's value axis: "1.2K". */
function formatCompact(value: number) {
  return numberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)
}

/** Money in whole dollars: "$1,284". */
export function formatCurrency(value: number) {
  return numberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value)
}

/** A chart's date tick: "Mar 3". Read in UTC, so it never shifts with the machine's time zone. */
function formatShortDate(date: Date) {
  return dateFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(date)
}

/** A chart tooltip's heading: "Tuesday, March 3, 2026". */
function formatLongDate(date: Date) {
  return dateFormat("en-US", { dateStyle: "full", timeZone: "UTC" }).format(date)
}

/** The day after `date`, the exclusive end of a daily bucket. */
function nextDay(date: Date) {
  return new Date(date.getTime() + DAY_MS)
}

/**
 * The visitors of one site over the 30 days up to `FIXED_DATE`, one bucket a day, with the same
 * days of the month before as `previous`. A smooth weekly swell and a slow climb, worked out
 * from the day's index, never drawn at random. The last day is still running.
 */
export const DAILY_VISITS: TimeSeriesPoint[] = Array.from({ length: 30 }, (_, index) => {
  const date = new Date(Date.UTC(2026, 1, 2 + index))
  const weekday = date.getUTCDay()
  const weekend = weekday === 0 || weekday === 6 ? 0.72 : 1
  const value = Math.round((1180 + index * 14 + Math.sin(index / 2.2) * 140) * weekend)
  const previous = Math.round((1090 + index * 9 + Math.cos(index / 2.6) * 120) * weekend)
  // Sales on most days, and refunds on a few, in whole dollars.
  const bar = Math.round(value * 0.31 + Math.cos(index / 1.7) * 60)
  const outline = index % 9 === 4 ? Math.round(bar * 0.18) : 0

  return { date, value, previous, bar, outline, partial: index === 29 }
})

/** The same days as `DAILY_VISITS`, split by where the visitors came from. */
export const DAILY_SOURCES: TimeSeriesPoint[] = DAILY_VISITS.map((point, index) => {
  const search = Math.round(point.value * (0.48 + Math.sin(index / 4) * 0.04))
  const social = Math.round(point.value * (0.2 + Math.cos(index / 3) * 0.05))
  return {
    date: point.date,
    value: point.value,
    partial: point.partial,
    values: { search, social, direct: point.value - search - social },
  }
})

/** The visitors line of `DAILY_VISITS` beside the month before, with no sales or refunds. */
export const DAILY_VISITORS: TimeSeriesPoint[] = DAILY_VISITS.map(
  ({ date, value, previous, partial }) => ({ date, value, previous, partial }),
)

/** How every daily chart reads its axes and tooltip, in one fixed locale and in UTC. */
export const DAILY_CHART_FORMATS = {
  formatTick: formatCompact,
  formatValue: formatNumber,
  formatDate: formatShortDate,
  formatTooltipDate: formatLongDate,
  bucketEnd: nextDay,
}

/** A ranked row of a breakdown: its name, its visitors and its revenue in whole dollars. */
export interface Source {
  name: string
  domain?: string
  visitors: number
  revenue: number
}

/** The traffic sources of one site, largest first, as a breakdown card ranks them. */
export const SOURCES: Source[] = [
  { name: "Google", domain: "google.test", visitors: 18_420, revenue: 4_912 },
  { name: "Direct", visitors: 9_311, revenue: 3_204 },
  { name: "Hacker News", domain: "news.ycombinator.test", visitors: 4_862, revenue: 1_120 },
  { name: "X", domain: "x.test", visitors: 2_315, revenue: 408 },
  { name: "GitHub", domain: "github.test", visitors: 1_102, revenue: 296 },
  { name: "Newsletter", visitors: 640, revenue: 233 },
]

/** The pages of one site, largest first. */
export const PAGES: Source[] = [
  { name: "/", visitors: 21_904, revenue: 5_302 },
  { name: "/pricing", visitors: 8_407, revenue: 3_880 },
  { name: "/blog/how-we-cut-our-hosting-bill-in-half", visitors: 5_118, revenue: 612 },
  { name: "/docs/getting-started", visitors: 3_260, revenue: 140 },
  { name: "/changelog", visitors: 1_044, revenue: 39 },
]
/** A landscape at the social card's 1.91:1, for a cover image. Bundled, so no story loads it from the network. */
export { default as COVER_IMAGE } from "./media/cover.svg"

/** A website's front page at 16:9, for a gallery tile or a capture. */
export { default as SCREENSHOT_IMAGE } from "./media/screenshot.svg"

/** A `data:` URL the browser cannot decode, so an image fails as a dead link would. */
export const BROKEN_IMAGE = "data:image/png;base64,AAAA"

/**
 * A square picture for an avatar or a favicon story: `label` in white on `background`, drawn on
 * a canvas and returned as a `data:` URL, so a story loads no file and reaches no host. The
 * colour is the picture's own, like a photo's, not one of the interface's tokens.
 */
export function drawImage(label: string, background: string, size = 64) {
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext("2d")
  if (!context) return ""

  context.fillStyle = background
  context.fillRect(0, 0, size, size)
  context.fillStyle = "white"
  context.font = `600 ${size * 0.5}px sans-serif`
  context.textAlign = "center"
  context.textBaseline = "middle"
  context.fillText(label, size / 2, size / 2)
  return canvas.toDataURL()
}

const PLAN_COLORS: Record<Site["plan"], string> = {
  Free: "slategray",
  Pro: "steelblue",
  Team: "seagreen",
}

/** A site's favicon: its first letter on its plan's colour. */
export function drawSiteIcon(site: Site) {
  return drawImage(site.name.charAt(0), PLAN_COLORS[site.plan])
}

export interface ApiKey {
  name: string
  prefix: string
  created: string
  lastUsed: string | null
}

export const API_KEYS: ApiKey[] = [
  {
    name: "Production server",
    prefix: "demo_T5st",
    created: "2026-02-04T12:00:00Z",
    lastUsed: "2026-03-03T11:58:00Z",
  },
  {
    name: "Agents",
    prefix: "demo_PvBh",
    created: "2026-01-12T12:00:00Z",
    lastUsed: "2026-02-25T12:00:00Z",
  },
  {
    name: "Weekly export",
    prefix: "demo_Smpl",
    created: "2025-12-08T12:00:00Z",
    lastUsed: null,
  },
]
