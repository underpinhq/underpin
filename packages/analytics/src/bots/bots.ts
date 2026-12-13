import { isbot } from "isbot"

/**
 * An empty header counts as `missing`. A match from `isbot` counts as `crawler`, including
 * monitors and HTTP libraries. An unusually old browser or OS version suggests a `spoofed` header.
 */
export type BotReason = "missing" | "crawler" | "spoofed"

// Conservative cutoffs reduce false positives for visitors on older browsers.
const MIN_VERSIONS = {
  chrome: 80,
  firefox: 80,
  safari: 13,
  ios: 13,
  android: 7,
} as const

type BrowserFamily = keyof typeof MIN_VERSIONS

// Chromium derivatives number their own releases independently of the Chrome token.
const VERSION_PATTERNS: [family: BrowserFamily, pattern: RegExp][] = [
  ["chrome", /Chrome\/(\d+)/],
  ["firefox", /Firefox\/(\d+)/],
  ["safari", /Version\/(\d+)[\d.]* Safari/],
  ["ios", /(?:iPhone |CPU )OS (\d+)_/],
  ["android", /Android (\d+)/],
]

// Limit only the version checks. A crawler token can occur anywhere in the header.
const MAX_USER_AGENT_LENGTH = 512

const BACKEND_CLIENT =
  /^(?:node|undici|node-fetch|axios|got|ky|bun|deno|python-requests|python-httpx|python-urllib|aiohttp|go-http-client|curl|wget|okhttp|java|apache-httpclient|ruby|faraday|guzzlehttp|reqwest)(?:[/\s]|$)/i

/** Flags browser or OS versions below the cutoff for their family. Ignores unreadable versions. */
export function isAncientBrowser(userAgent: string): boolean {
  return VERSION_PATTERNS.some(([family, pattern]) => {
    const version = Number(userAgent.match(pattern)?.[1])
    return version < MIN_VERSIONS[family]
  })
}

/** Matches default backend user agents such as `node` or `curl` only if `isbot` also flags them. */
export function isBackendClient(userAgent: string): boolean {
  return BACKEND_CLIENT.test(userAgent) && isbot(userAgent)
}

/**
 * Returns a bot reason or `null` based on the user agent alone. Check IPs and referrers separately.
 * @example
 * detectBot(request.headers.get("user-agent"))
 * detectBot("Googlebot/2.1 (+http://www.google.com/bot.html)") // "crawler"
 */
export function detectBot(userAgent: string | null | undefined): BotReason | null {
  if (!userAgent) return "missing"

  if (isbot(userAgent)) return "crawler"
  if (isAncientBrowser(userAgent.slice(0, MAX_USER_AGENT_LENGTH))) return "spoofed"

  return null
}

/** Returns true for any reason reported by {@link detectBot}. */
export function isBot(userAgent: string | null | undefined): boolean {
  return detectBot(userAgent) !== null
}
