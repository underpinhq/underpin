import { numberFormat } from "../src/lib/intl"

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

export const SITES: Site[] = [
  { id: "site_1", name: "Acme", domain: "acme.com", plan: "Team", visitors: 184_210 },
  { id: "site_2", name: "Northwind", domain: "northwind.io", plan: "Pro", visitors: 92_874 },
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
