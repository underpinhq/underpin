// `parseUserAgent` preserves case, so normalize names to lowercase for lookup.
const BROWSER_LOGOS: Record<string, string> = {
  brave: "brave",
  chrome: "chrome",
  "mobile chrome": "chrome",
  "chrome headless": "chrome",
  "chrome webview": "chrome",
  chromium: "chromium",
  safari: "safari",
  "mobile safari": "safari-ios",
  mobilesafari: "safari-ios",
  firefox: "firefox",
  "mobile firefox": "firefox",
  "firefox focus": "firefox",
  edge: "edge",
  opera: "opera",
  "opera mini": "opera",
  "opera mobi": "opera",
  "opera tablet": "opera",
  "opera touch": "opera",
  "opera coast": "opera",
  "opera gx": "opera-gx",
  "samsung internet": "samsung-internet",
  vivaldi: "vivaldi",
  yandex: "yandex",
  ucbrowser: "uc",
}

// Tools like Plausible store names that `parseUserAgent` never returns.
const IMPORTED_BROWSER_NAMES: Record<string, string> = {
  "chrome mobile": "chrome",
  "firefox mobile": "firefox",
  "microsoft edge": "edge",
  "samsung browser": "samsung-internet",
  "yandex browser": "yandex",
  "uc browser": "uc",
  // Tor Browser identifies itself as Firefox, so only imports name it.
  tor: "tor",
}

/** Returns the logo key for a `parseUserAgent` or imported name, or `undefined` if unknown. */
export function findBrowserLogo(name: string): string | undefined {
  const key = name.trim().toLowerCase()
  return BROWSER_LOGOS[key] ?? IMPORTED_BROWSER_NAMES[key]
}

export type OsMark =
  | "apple"
  | "android"
  | "windows"
  | "linux"
  | "ubuntu"
  | "chrome"
  | "harmonyos"
  | "fedora"
  | "debian"
  | "freebsd"
  | "playstation"

// First match wins. Put specific names before their families.
const OS_PATTERNS: [mark: OsMark, pattern: RegExp][] = [
  ["apple", /^(?:macos|mac os|ios|ipados|watchos|visionos)\b/i],
  ["chrome", /^(?:chrome os|chromium os|chromecast)\b/i],
  ["harmonyos", /^(?:harmonyos|openharmony)\b/i],
  ["android", /^android\b/i],
  ["windows", /^windows\b/i],
  ["ubuntu", /^ubuntu\b/i],
  ["fedora", /^fedora\b/i],
  ["debian", /^debian\b/i],
  ["freebsd", /^freebsd\b/i],
  ["playstation", /^playstation\b/i],
  [
    "linux",
    /^(?:linux|arch|gentoo|mint|suse|slackware|centos|red hat|mageia|manjaro|kubuntu|elementary os|deepin|pop!_os)\b/i,
  ],
]

/** Returns the mark for a `parseUserAgent` system name or `undefined` if none matches. */
export function findOsMark(name: string): OsMark | undefined {
  return OS_PATTERNS.find(([, pattern]) => pattern.test(name.trim()))?.[0]
}

/** Device types returned by `parseUserAgent`. */
export const DEVICE_TYPES: readonly string[] = [
  "desktop",
  "mobile",
  "tablet",
  "smarttv",
  "console",
  "wearable",
  "xr",
  "embedded",
]
