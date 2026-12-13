import {
  getParentDomains,
  isHostname,
  isHostnameAllowed,
  type SiteHostnames,
} from "@underpin/utils/http"

export type { SiteHostnames } from "@underpin/utils/http"

export type Medium = "search" | "social" | "email" | "paid" | "chatbot" | "unknown"

export type ReferrerEntry = [source: string, medium: Medium]

/** Use lowercase host keys, such as `{ "google.com": ["Google", "search"] }`. */
export type ReferrerDataset = Record<string, ReferrerEntry>

export type Channel =
  | "Direct"
  | "Organic Search"
  | "Paid Search"
  | "Organic Social"
  | "Paid Social"
  | "Email"
  | "Referral"
  | "Affiliate"
  | "Display"
  | "AI"
  | "Other"

/** The campaign parameters and ad click ids of a landing URL. */
export interface Attribution {
  utm_source?: string
  utm_medium?: string
  gclid?: string
  gclsrc?: string
  wbraid?: string
  gbraid?: string
  msclkid?: string
  yclid?: string
  fbclid?: string
  igshid?: string
  ttclid?: string
  li_fat_id?: string
  twclid?: string
}

export interface ReferrerInput extends Attribution {
  referrer?: string
}

export interface ReferrerClassification {
  /** Canonical name, raw host, `utm_source` or "" if none applies. */
  source: string
  channel: Channel
}

export interface ResolvedReferrer extends ReferrerClassification {
  /** The referrer host without "www.", or "" for a self-referral, a pass-through host or none. */
  domain: string
}

export interface ReferrerClassifierOptions {
  /** Entries checked before the dataset. Defaults to {@link REFERRER_OVERRIDES}. */
  overrides?: ReferrerDataset
  /** Source names to display differently. Defaults to {@link REFERRER_RENAMES}. */
  renames?: Record<string, string>
  /** Ignore these hosts and their subdomains. Defaults to {@link PASS_THROUGH_HOSTS}. */
  passThroughHosts?: ReadonlySet<string>
  /**
   * Without a referrer, try the lowercased `utm_source` here after host and name lookups fail.
   * If `utm_source` is missing, only "chatbot" matches for `utm_medium` count.
   */
  findSource?: (utmSource: string) => ReferrerEntry | undefined
}

export interface ReferrerClassifier {
  /** Pass a normalized host with self-referrals and pass-through hosts already filtered out. */
  classifyReferrer(host: string, attribution?: Attribution): ReferrerClassification
  /**
   * Pass the raw `Referer` and campaign parameters. Supply `site` to ignore self-referrals.
   * Campaign tags and click IDs still apply when the classifier ignores a host.
   */
  resolveReferrer(attribution: ReferrerInput, site?: SiteHostnames): ResolvedReferrer
}

/** Fills gaps in the dataset, especially for AI assistants and developer communities. */
export const REFERRER_OVERRIDES: ReferrerDataset = {
  "x.com": ["X", "social"],
  "bsky.app": ["Bluesky", "social"],
  "mastodon.social": ["Mastodon", "social"],
  "mastodon.online": ["Mastodon", "social"],
  "threads.net": ["Threads", "social"],
  "producthunt.com": ["Product Hunt", "social"],
  "lobste.rs": ["Lobsters", "social"],
  "indiehackers.com": ["Indie Hackers", "social"],
  "dev.to": ["Dev.to", "social"],
  "medium.com": ["Medium", "social"],
  "substack.com": ["Substack", "social"],
  "lemmy.world": ["Lemmy", "social"],
  "flipboard.com": ["Flipboard", "social"],
  "twitch.tv": ["Twitch", "social"],
  "discord.com": ["Discord", "social"],
  "discordapp.com": ["Discord", "social"],
  "slack.com": ["Slack", "social"],
  "teams.microsoft.com": ["Microsoft Teams", "social"],
  "t.me": ["Telegram", "social"],
  "telegram.me": ["Telegram", "social"],
  "wa.me": ["WhatsApp", "social"],
  "whatsapp.com": ["WhatsApp", "social"],
  "claude.ai": ["Claude", "chatbot"],
  "perplexity.ai": ["Perplexity", "chatbot"],
  "pplx.ai": ["Perplexity", "chatbot"],
  "gemini.google.com": ["Gemini", "chatbot"],
  "bard.google.com": ["Gemini", "chatbot"],
  "copilot.microsoft.com": ["Copilot", "chatbot"],
  "copilot.com": ["Copilot", "chatbot"],
  "copilot.cloud.microsoft": ["Copilot", "chatbot"],
  "deepseek.com": ["DeepSeek", "chatbot"],
  "grok.com": ["Grok", "chatbot"],
  "x.ai": ["Grok", "chatbot"],
  "you.com": ["You.com", "chatbot"],
  "phind.com": ["Phind", "chatbot"],
  "chat.mistral.ai": ["Mistral", "chatbot"],
  "notebooklm.google.com": ["NotebookLM", "chatbot"],
  "aistudio.google.com": ["Google AI Studio", "chatbot"],
  "kimi.com": ["Kimi", "chatbot"],
  "duck.ai": ["Duck.ai", "chatbot"],
  "chat.qwen.ai": ["Qwen", "chatbot"],
  "t3.chat": ["T3 Chat", "chatbot"],
  "lumo.proton.me": ["Lumo", "chatbot"],
}

const GOOGLE_SEARCH_SUBDOMAINS = new Set(["images", "news", "video", "lens", "scholar", "books"])

/**
 * Ignore returns from sign-in and checkout so sessions keep their original source.
 * Match hosts and subdomains because cross-origin referrers can omit the path.
 */
export const PASS_THROUGH_HOSTS: ReadonlySet<string> = new Set([
  "accounts.google.com",
  "appleid.apple.com",
  "login.microsoftonline.com",
  "login.live.com",
  "checkout.stripe.com",
  "billing.stripe.com",
  "buy.stripe.com",
  "invoice.stripe.com",
  "hooks.stripe.com",
  "paypal.com",
  "polar.sh",
  "checkout.paddle.com",
  "buy.paddle.com",
  "pay.paddle.io",
  "lemonsqueezy.com",
])

// Organic shares can carry `fbclid` or `igshid`, so neither implies a paid visit.
const CLICK_IDS: [param: keyof Attribution, source: ReferrerEntry, channel?: Channel][] = [
  ["gclid", ["Google", "search"], "Paid Search"],
  ["gclsrc", ["Google", "search"], "Paid Search"],
  ["wbraid", ["Google", "search"], "Paid Search"],
  ["gbraid", ["Google", "search"], "Paid Search"],
  ["msclkid", ["Bing", "search"], "Paid Search"],
  ["yclid", ["Yandex", "search"], "Paid Search"],
  ["ttclid", ["TikTok", "social"], "Paid Social"],
  ["li_fat_id", ["LinkedIn", "social"], "Paid Social"],
  ["twclid", ["X", "social"], "Paid Social"],
  ["fbclid", ["Facebook", "social"]],
  ["igshid", ["Instagram", "social"]],
]

export const REFERRER_RENAMES: Record<string, string> = {
  Twitter: "X",
  "Claude.ai": "Claude",
  "Perplexity.ai": "Perplexity",
  "Google Gemini": "Gemini",
  "Microsoft Copilot": "Copilot",
  "Mistral.ai": "Mistral",
  "META.ai": "Meta AI",
}

// GA4 default channel grouping rules for utm_medium.
const PAID_MEDIUM = /^(.*cp.*|ppc|retargeting|paid.*)$/
const SOCIAL_MEDIUM = /^(social|social-network|social-media|sm|social network|social media)$/
const EMAIL_MEDIUM = /^e[-_ ]?mail$/
const DISPLAY_MEDIUM = /^(display|cpm|banner)$/
const AI_MEDIUM = /^(ai|ai-assistant|ai-chat|ai-search|chatbot|llm|mcp)$/

// A hostname like `constructor` can also be an inherited property.
function ownEntry(dataset: ReferrerDataset, key: string): ReferrerEntry | undefined {
  return Object.hasOwn(dataset, key) ? dataset[key] : undefined
}

function nameKey(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "")
}

function parseHost(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase()
  } catch {
    return ""
  }
}

function stripWww(host: string): string {
  return host.replace(/^www\./, "")
}

/** Returns the lowercase host of a `Referer` URL without `www.`, or "" for invalid input. */
export function referrerHost(url: string): string {
  return stripWww(parseHost(url))
}

function readSourceTag(value: string): string {
  // Keep the original tag when referrerHost returns an empty string.
  // oxlint-disable-next-line typescript/prefer-nullish-coalescing
  return value.includes("://") ? referrerHost(value) || value : value
}

function resolveChannel(
  medium: Medium | null,
  utmMedium: string,
  attribution: Attribution,
): Channel {
  // Paid click IDs take precedence over campaign tags.
  const paid = CLICK_IDS.find(([param, , channel]) => channel && attribution[param])?.[2]
  if (paid) return paid

  // Check AI and display first because the paid pattern also matches "mcp" and "cpm".
  if (AI_MEDIUM.test(utmMedium)) return "AI"
  if (DISPLAY_MEDIUM.test(utmMedium)) return "Display"
  if (PAID_MEDIUM.test(utmMedium)) return medium === "social" ? "Paid Social" : "Paid Search"
  if (EMAIL_MEDIUM.test(utmMedium)) return "Email"
  if (utmMedium === "affiliate") return "Affiliate"
  if (SOCIAL_MEDIUM.test(utmMedium)) return "Organic Social"
  if (utmMedium === "organic") return "Organic Search"
  if (utmMedium === "referral") return "Referral"

  switch (medium) {
    case "search":
      return "Organic Search"
    case "social":
      return "Organic Social"
    case "email":
      return "Email"
    case "chatbot":
      return "AI"
    // The dataset uses "paid" for ad networks such as DoubleClick.
    case "paid":
      return "Display"
    case "unknown":
      return "Referral"
  }

  return utmMedium || attribution.utm_source ? "Other" : "Direct"
}

/**
 * Classify visits by source and GA4-style channel using your own dataset.
 * The package excludes Snowplow's GPL-3.0 list. Download it with `underpin-referers` or
 * `@underpin/analytics/referrer-dataset` and commit the list and licence notice.
 * Custom overrides, renames and pass-through hosts replace their respective defaults.
 * @example
 * import dataset from "./data/referers.json" with { type: "json" }
 * const { resolveReferrer } = createReferrerClassifier(dataset as ReferrerDataset)
 * resolveReferrer({ referrer: "https://news.ycombinator.com/" }).source // "Hacker News"
 */
export function createReferrerClassifier(
  dataset: ReferrerDataset,
  options: ReferrerClassifierOptions = {},
): ReferrerClassifier {
  const {
    overrides = REFERRER_OVERRIDES,
    renames = REFERRER_RENAMES,
    passThroughHosts = PASS_THROUGH_HOSTS,
    findSource,
  } = options

  // Group tags like "producthunt" with referrals from Product Hunt.
  const byName = new Map<string, ReferrerEntry>()
  for (const [name, medium] of [...Object.values(dataset), ...Object.values(overrides)]) {
    const canonical = renames[name] ?? name
    byName.set(nameKey(canonical), [canonical, medium])
    byName.set(nameKey(name), [canonical, medium])
  }

  // Without this check, Docs and Drive inherit the search classification of google.<tld>.
  function isGoogleProduct(host: string, key: string, [name, medium]: ReferrerEntry) {
    if (name !== "Google") return false
    if (medium === "unknown") return true
    if (medium !== "search" || !key.startsWith("google.") || host === key) return false
    return !GOOGLE_SEARCH_SUBDOMAINS.has(host.slice(0, -key.length - 1))
  }

  // Match hosts and parent domains only. Dataset entries with paths cannot match a host.
  function lookup(host: string): ReferrerEntry | undefined {
    for (const key of getParentDomains(host)) {
      const hit = ownEntry(overrides, key) ?? ownEntry(dataset, key)
      if (!hit) continue
      if (isGoogleProduct(host, key, hit)) return
      return [renames[hit[0]] ?? hit[0], hit[1]]
    }
  }

  function lookupSource(utmSource: string): ReferrerEntry | undefined {
    if (!utmSource) return
    return (
      lookup(utmSource) ??
      lookup(`${utmSource}.com`) ??
      byName.get(nameKey(utmSource)) ??
      findSource?.(utmSource)
    )
  }

  function lookupWithoutReferrer(utmSource: string, utmMedium: string, attribution: Attribution) {
    if (utmSource) return lookupSource(utmSource)
    const assistant = lookupSource(utmMedium)
    if (assistant?.[1] === "chatbot") return assistant
    return CLICK_IDS.find(([param]) => attribution[param])?.[1]
  }

  function classifyReferrer(host: string, attribution: Attribution = {}): ReferrerClassification {
    const utmSource = readSourceTag((attribution.utm_source ?? "").toLowerCase())
    const utmMedium = (attribution.utm_medium ?? "").toLowerCase()
    const hit = host ? lookup(host) : lookupWithoutReferrer(utmSource, utmMedium, attribution)
    // A hostname in `utm_source` counts as a referral even without a Referer header.
    const medium = hit?.[1] ?? (host || isHostname(utmSource) ? "unknown" : null)
    const source = hit?.[0] ?? host

    return {
      // An empty source must fall back to the tag.
      // oxlint-disable-next-line typescript/prefer-nullish-coalescing
      source: source || utmSource,
      channel: resolveChannel(medium, utmMedium, attribution),
    }
  }

  function resolveReferrer(attribution: ReferrerInput, site?: SiteHostnames): ResolvedReferrer {
    // A site can register `www.example.com`, so match before dropping `www.`.
    const fullHost = attribution.referrer ? parseHost(attribution.referrer) : ""
    const host = stripWww(fullHost)
    const isSelfReferral =
      site !== undefined && fullHost !== "" && isHostnameAllowed(fullHost, site)
    const isPassThrough = getParentDomains(host).some(key => passThroughHosts.has(key))
    const domain = isSelfReferral || isPassThrough ? "" : host

    return { domain, ...classifyReferrer(domain, attribution) }
  }

  return { classifyReferrer, resolveReferrer }
}
