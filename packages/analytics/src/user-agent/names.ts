import { ucFirst } from "@underpin/utils/string"
import type { IResult } from "ua-parser-js"

/** Missing values are empty strings unless a field specifies a default. */
export interface ParsedUserAgent {
  browser: string
  /** Drops the "Mobile " prefix so "Mobile Safari" and "Safari" share a family. */
  browserFamily: string
  browserVersion: string
  os: string
  osVersion: string
  /**
   * Defaults to "desktop" when a nonempty user agent gives no device type.
   * Other values include "mobile", "tablet", "smarttv", "console", "wearable", "xr" and "embedded".
   */
  deviceType: string
  deviceVendor: string
  deviceModel: string
}

const MOBILE_PREFIX = "Mobile "

// Restore the "Mobile " prefix that 1.x omits on some builds.
const MOBILE_BUILDS: Record<string, RegExp> = {
  chrome: /\bchrome\/[\w.]+ mobile\b|\b(?:crios|crmo)\//i,
  firefox: /\b(?:mobile|tablet);[^)]*\brv:[\w.]+[^)]*\).*\bfirefox\/|\bfxios\//i,
  safari: /\bmobile\/\w+ safari\/|\bversion\/[\w.]+ mobile safari\//i,
}

const OS_NAMES: Record<string, string> = {
  "Mac OS": "macOS",
  "Chromium OS": "Chrome OS",
  "Windows Phone OS": "Windows Phone",
  WEBOS: "webOS",
  WebOS: "webOS",
}

// 1.x treats CE and RT as versions. Stored names follow 2.x.
const WINDOWS_EDITIONS: Record<string, string> = {
  CE: "Windows CE",
  RT: "Windows RT",
}

function toBrowser(name: string, userAgent: string): string {
  // 2.x reads an iPad app's web view as desktop Safari unless it carries Safari's own version.
  const isIpadWebView = /\bipad\b/i.test(userAgent) && !/\bversion\//i.test(userAgent)
  if (/^(?:mobile )?safari$/i.test(name) && isIpadWebView) return "Safari"

  const mobileBuild = MOBILE_BUILDS[name.toLowerCase()]
  if (!mobileBuild?.test(userAgent)) return name

  return `${MOBILE_PREFIX}${ucFirst(name)}`
}

function toOs(name: string, version: string, userAgent: string): [name: string, version: string] {
  const edition = name === "Windows" ? WINDOWS_EDITIONS[version] : undefined
  if (edition) return [edition, ""]

  // HarmonyOS devices can report the Android version instead.
  if (name === "HarmonyOS" && !/\bharmonyos[ /;]*\d/i.test(userAgent)) return [name, ""]

  // Safari 26+ freezes the iOS token at 18.x. Only trust Version/ in Safari's position
  // because apps can use the same token for their own releases.
  if (name === "iOS" && /^18(?:\.|$)/.test(version)) {
    const release = /\(KHTML, like Gecko\) Version\/(\d+(?:\.\d+)*) .*\bSafari\//.exec(
      userAgent,
    )?.[1]
    if (release && Number.parseInt(release, 10) >= 26) return [name, release]
  }

  return [OS_NAMES[name] ?? name, version]
}

function toBrowserFamily(browser: string): string {
  return browser.startsWith(MOBILE_PREFIX) ? browser.slice(MOBILE_PREFIX.length) : browser
}

function toDeviceType(result: IResult): string {
  // 1.x types Xiaomi's Pad tablets as phones.
  if (/^(?:xiaomi|redmi) pad\b/i.test(result.device.model ?? "")) return "tablet"

  return result.device.type ?? "desktop"
}

/** Turns a 1.x result into the names 2.x gives for the same user agent. */
export function toStoredNames(result: IResult): ParsedUserAgent {
  const browser = toBrowser(result.browser.name ?? "", result.ua)
  const [os, osVersion] = toOs(result.os.name ?? "", result.os.version ?? "", result.ua)

  return {
    browser,
    browserFamily: toBrowserFamily(browser),
    browserVersion: result.browser.version ?? "",
    os,
    osVersion,
    deviceType: toDeviceType(result),
    deviceVendor: result.device.vendor ?? "",
    deviceModel: result.device.model ?? "",
  }
}

/** Minimum result shape for `ua-parser-js` 2.x, PRO or another custom parser. */
export interface UserAgentParserResult {
  browser: { name?: string; version?: string }
  os: { name?: string; version?: string }
  device: { type?: string; vendor?: string; model?: string }
}

export function fromParserResult(result: UserAgentParserResult): ParsedUserAgent {
  const browser = result.browser.name ?? ""

  return {
    browser,
    browserFamily: toBrowserFamily(browser),
    browserVersion: result.browser.version ?? "",
    os: result.os.name ?? "",
    osVersion: result.os.version ?? "",
    deviceType: result.device.type ?? "desktop",
    deviceVendor: result.device.vendor ?? "",
    deviceModel: result.device.model ?? "",
  }
}
