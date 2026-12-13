import type { ParsedUserAgent } from "./names.js"

/**
 * Use lowercase header names or pass the request's `Headers` directly to `parseUserAgent`.
 * Chromium sends brand, mobile and platform hints by default. Request the rest with `Accept-CH`.
 */
export interface ClientHints {
  "sec-ch-ua"?: string | null
  "sec-ch-ua-full-version-list"?: string | null
  "sec-ch-ua-mobile"?: string | null
  "sec-ch-ua-model"?: string | null
  "sec-ch-ua-platform"?: string | null
  "sec-ch-ua-platform-version"?: string | null
}

type HintName = keyof ClientHints

interface Brand {
  name: string
  version: string
}

// Only known brands can replace a generic browser name in stored data.
const BRAND_NAMES: Record<string, string> = {
  "Google Chrome": "Chrome",
  "Microsoft Edge": "Edge",
  Brave: "Brave",
  Opera: "Opera",
  "Opera GX": "Opera GX",
  "Samsung Internet": "Samsung Internet",
  Vivaldi: "Vivaldi",
  Yandex: "Yandex",
  YaBrowser: "Yandex",
}

const GENERIC_BROWSERS = new Set(["Chrome", "Mobile Chrome", "Chromium"])

const PLATFORM_NAMES: Record<string, string> = {
  Android: "Android",
  "Chrome OS": "Chrome OS",
  "Chromium OS": "Chrome OS",
  iOS: "iOS",
  Linux: "Linux",
  macOS: "macOS",
  Windows: "Windows",
}

const FROZEN_BROWSER_VERSION = /^\d+\.0\.0\.0$/
const FROZEN_ANDROID_MODEL = "K"
const FROZEN_OS_VERSIONS: Record<string, string> = {
  macOS: "10.15.7",
  Android: "10",
  Windows: "10",
}

function readHint(hints: ClientHints | Headers, name: HintName): string {
  const value = hints instanceof Headers ? hints.get(name) : hints[name]
  return value?.trim() ?? ""
}

function unquote(value: string): string {
  return value.replace(/^"(.*)"$/, "$1")
}

function parseBrands(value: string): Brand[] {
  const brands: Brand[] = []

  for (const [, name = "", version = ""] of value.matchAll(/"([^"]*)"\s*;\s*v\s*=\s*"([^"]*)"/g)) {
    // Browsers vary a fake brand to discourage exact matches on the whole list.
    if (!/not.?a.?brand/i.test(name)) brands.push({ name, version })
  }

  return brands
}

function findBrand(hints: ClientHints | Headers): Brand | undefined {
  const fullVersions = parseBrands(readHint(hints, "sec-ch-ua-full-version-list"))
  const brands = fullVersions.length ? fullVersions : parseBrands(readHint(hints, "sec-ch-ua"))

  return brands.find(brand => brand.name !== "Chromium" && BRAND_NAMES[brand.name])
}

// Platform versions 13+ mean Windows 11, 1–12 mean Windows 10 and 0 is ambiguous.
function toWindowsVersion(platformVersion: string): string {
  const major = Number(platformVersion.split(".")[0])
  if (!major) return ""

  return major >= 13 ? "11" : "10"
}

function applyBrowser(parsed: ParsedUserAgent, hints: ClientHints | Headers): ParsedUserAgent {
  const brand = findBrand(hints)
  const name = brand && BRAND_NAMES[brand.name]
  if (!brand || !name) return parsed

  // Brave can send a plain Chrome user agent.
  if (GENERIC_BROWSERS.has(parsed.browser) && name !== "Chrome") {
    return { ...parsed, browser: name, browserFamily: name, browserVersion: brand.version }
  }

  const sameRelease = brand.version.split(".")[0] === parsed.browserVersion.split(".")[0]
  if (
    sameRelease &&
    brand.version.includes(".") &&
    FROZEN_BROWSER_VERSION.test(parsed.browserVersion)
  ) {
    return { ...parsed, browserVersion: brand.version }
  }

  return parsed
}

function applyPlatform(parsed: ParsedUserAgent, hints: ClientHints | Headers): ParsedUserAgent {
  const platform = PLATFORM_NAMES[unquote(readHint(hints, "sec-ch-ua-platform"))]
  if (!platform) return parsed

  const result = { ...parsed }
  if (!result.os) result.os = platform
  if (result.os !== platform) return result

  const platformVersion = unquote(readHint(hints, "sec-ch-ua-platform-version"))
  const version = platform === "Windows" ? toWindowsVersion(platformVersion) : platformVersion
  const frozen = FROZEN_OS_VERSIONS[platform]

  if (version && (!result.osVersion || result.osVersion === frozen)) {
    result.osVersion = platform === "Android" ? version.replace(/(\.0)+$/, "") : version
  }

  return result
}

function applyDevice(parsed: ParsedUserAgent, hints: ClientHints | Headers): ParsedUserAgent {
  const result = { ...parsed }
  const model = unquote(readHint(hints, "sec-ch-ua-model"))

  if (model && (!result.deviceModel || result.deviceModel === FROZEN_ANDROID_MODEL)) {
    result.deviceModel = model
  }

  if (readHint(hints, "sec-ch-ua-mobile") === "?1" && result.deviceType === "desktop") {
    result.deviceType = "mobile"
  }

  return result
}

export function applyClientHints(
  parsed: ParsedUserAgent,
  hints: ClientHints | Headers,
): ParsedUserAgent {
  return applyDevice(applyPlatform(applyBrowser(parsed, hints), hints), hints)
}
