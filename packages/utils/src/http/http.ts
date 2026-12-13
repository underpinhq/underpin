import { compact } from "../array/array.js"
import {
  HTTP_PROTOCOL,
  isLocalhostUrl,
  normalizeUrl,
  removeTrailingSlash,
  trimSlashes,
} from "../internal/url.js"

const ABSOLUTE_URL = /^(https?:)?\/\//i

/** Accepts only absolute HTTP and HTTPS URLs. */
export function isValidUrl(url?: string): boolean {
  if (!url || typeof url !== "string") return false

  try {
    const { protocol } = new URL(url)
    return protocol === "http:" || protocol === "https:"
  } catch {
    return false
  }
}

/**
 * Adds HTTPS by default or HTTP for localhost. Accepts `//host` and leaves
 * existing HTTP and HTTPS schemes unchanged. Set `secure` to override the default.
 */
export function addProtocol(url?: string, secure?: boolean): string {
  if (!url) return ""
  if (HTTP_PROTOCOL.test(url)) return url

  const protocol = (secure ?? !isLocalhostUrl(url)) ? "https" : "http"

  return url.startsWith("//") ? `${protocol}:${url}` : `${protocol}://${url}`
}

/** Strips `http://`, `https://` or a leading `//`, ignoring case. */
export function removeProtocol(url?: string): string {
  return url?.replace(ABSOLUTE_URL, "") ?? ""
}

/** Returns the hostname without `www.`, or the input if {@link isValidUrl} rejects it. */
export function getDomain(url: string): string {
  if (!isValidUrl(url)) return url

  const { hostname } = new URL(url)
  return hostname.startsWith("www.") ? hostname.slice(4) : hostname
}

/** Treats HTTP, HTTPS and `//host` links as external, even on the current host. */
export function isExternalUrl(url?: string): boolean {
  if (!url) return false
  return ABSOLUTE_URL.test(url)
}

/** Trims trailing slashes from the base and joins nonempty segments with one slash. */
export function joinUrlPaths(base: string, ...paths: string[]): string {
  if (!base) return ""

  let result = normalizeUrl(base)

  for (const path of paths) {
    if (!path) continue

    const trimmedPath = trimSlashes(path)
    if (trimmedPath) result += `/${trimmedPath}`
  }

  return result
}

/** Adds or replaces query parameters. Returns the input if parsing fails. */
export function setQueryParams(
  url: string,
  params: Record<string, string | number | boolean>,
): string {
  try {
    const parsedUrl = new URL(url)

    for (const [key, value] of Object.entries(params)) {
      parsedUrl.searchParams.set(key, String(value))
    }

    // URL can add a root slash before the query. A slash on a longer path belongs to the path.
    const result = parsedUrl.toString()
    return parsedUrl.pathname === "/"
      ? result.replace(`${parsedUrl.origin}/?`, `${parsedUrl.origin}?`)
      : result
  } catch {
    return url
  }
}

/** Preserves the fragment on absolute URLs. If parsing fails, drops everything from `?` on. */
export function removeQueryParams(url?: string): string {
  if (!url) return ""

  try {
    const parsedUrl = new URL(url)
    parsedUrl.search = ""
    return normalizeUrl(parsedUrl.toString())
  } catch {
    const questionIndex = url.indexOf("?")
    return questionIndex !== -1 ? url.substring(0, questionIndex) : url
  }
}

const TRACKING_PARAMS: ReadonlySet<string> = new Set([
  "fbclid",
  "gclid",
  "gbraid",
  "wbraid",
  "msclkid",
  "dclid",
  "twclid",
  "ttclid",
  "li_fat_id",
  "igshid",
  "yclid",
  "mc_cid",
  "mc_eid",
  "_hsenc",
  "_hsmi",
])

function decodeQueryKey(key: string) {
  try {
    return decodeURIComponent(key)
  } catch {
    return key
  }
}

function isTrackingParam(pair: string) {
  const [key = ""] = pair.split("=", 1)
  const name = decodeQueryKey(key).toLowerCase()
  return name.startsWith("utm_") || TRACKING_PARAMS.has(name)
}

/**
 * Strips the protocol, leading `www.`, trailing slash, `utm_*` and common click IDs.
 * Keeps other parameters and the fragment as written. Also accepts bare domains.
 * @example
 * formatDisplayUrl("https://www.example.com/ai/?utm_source=x&ref=y") // "example.com/ai?ref=y"
 */
export function formatDisplayUrl(url?: string): string {
  if (!url) return ""

  const [beforeHash = "", ...hashParts] = url.trim().split("#")
  const [path = "", ...queryParts] = beforeHash.split("?")
  const hash = hashParts.join("#")

  const base = removeTrailingSlash(removeProtocol(path).replace(/^www\./i, ""))
  const query = queryParts
    .join("?")
    .split("&")
    .filter(pair => pair && !isTrackingParam(pair))
    .join("&")

  return `${base === "/" ? "" : base}${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`
}

/**
 * Accepts paths starting with a slash and a word character, such as `/images/photo.png`.
 * Allows only `http:`, `https:` and `data:` URLs. Rejects `javascript:`.
 */
export function isValidImageSrc(src?: string | null): src is string {
  if (!src) return false
  if (/^\/\w/.test(src)) return true

  try {
    const { protocol } = new URL(src)
    return protocol === "http:" || protocol === "https:" || protocol === "data:"
  } catch {
    return false
  }
}

const HOSTNAME = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)*\.(?:[a-z]{2,}|xn--[a-z0-9-]+)$/i

/** Matches bare hostnames such as `example.com`, including punycode top-level domains. */
export function isHostname(value: string): boolean {
  return HOSTNAME.test(value)
}

/** Trims whitespace, lowercases the hostname and removes the trailing root dot. */
export function normalizeHostname(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/\.$/, "")
}

/** Removes a leading `*.` from a domain. */
export function stripWildcard(domain: string): string {
  return domain.replace(/^\*\./, "")
}

/** Both `example.com` and `*.example.com` match the domain itself and its subdomains. */
export function isWithinDomain(hostname: string, domain: string): boolean {
  const host = normalizeHostname(hostname)
  const base = normalizeHostname(stripWildcard(domain))

  if (!host || !base) return false

  return host === base || host.endsWith(`.${base}`)
}

/**
 * Pass a normalized hostname. The list starts with that host and omits the top-level domain.
 * @example
 * getParentDomains("m.facebook.com") // ["m.facebook.com", "facebook.com"]
 */
export function getParentDomains(hostname: string): string[] {
  const labels = hostname.split(".")
  return labels.slice(0, -1).map((_, index) => labels.slice(index).join("."))
}

export interface SiteHostnames {
  /** Includes all subdomains. */
  domain: string
  /** Use normalized hostnames for exact matches or `*.example.com` to include subdomains. */
  extraHostnames?: string[]
}

/**
 * Matches the site's domain and subdomains. Extra hostnames match exactly unless
 * they start with `*.`.
 * @example
 * isHostnameAllowed("app.example.com", { domain: "example.com" }) // true
 * isHostnameAllowed("shop.example.net", { domain: "example.com", extraHostnames: ["*.example.net"] }) // true
 */
export function isHostnameAllowed(hostname: string, site: SiteHostnames): boolean {
  if (isWithinDomain(hostname, site.domain)) return true

  return (site.extraHostnames ?? []).some(entry =>
    entry.startsWith("*.")
      ? isWithinDomain(hostname, entry)
      : normalizeHostname(hostname) === entry,
  )
}

/**
 * The IP ranges Cloudflare proxies traffic from, IPv4 first, then IPv6.
 * Update from https://www.cloudflare.com/ips/ when Cloudflare publishes changes.
 */
export const CLOUDFLARE_IP_RANGES: readonly string[] = [
  "173.245.48.0/20",
  "103.21.244.0/22",
  "103.22.200.0/22",
  "103.31.4.0/22",
  "141.101.64.0/18",
  "108.162.192.0/18",
  "190.93.240.0/20",
  "188.114.96.0/20",
  "197.234.240.0/22",
  "198.41.128.0/17",
  "162.158.0.0/15",
  "104.16.0.0/13",
  "104.24.0.0/14",
  "172.64.0.0/13",
  "131.0.72.0/22",
  "2400:cb00::/32",
  "2606:4700::/32",
  "2803:f800::/32",
  "2405:b500::/32",
  "2405:8100::/32",
  "2a06:98c0::/29",
  "2c0f:f248::/32",
]

// Reject leading zeros to avoid ambiguous octal addresses.
const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/
const IPV6_GROUP = /^[0-9a-f]{1,4}$/i

function parseIpv4(value: string) {
  if (!IPV4.test(value)) return

  return value.split(".").map(Number)
}

function parseIpv6(value: string) {
  let address = value
  const lastColon = address.lastIndexOf(":")

  // Rewrite a trailing dotted IPv4 part as two hex groups.
  if (lastColon !== -1 && address.includes(".", lastColon)) {
    const ipv4 = parseIpv4(address.slice(lastColon + 1))
    if (!ipv4) return

    const [a = 0, b = 0, c = 0, d = 0] = ipv4
    address = `${address.slice(0, lastColon + 1)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`
  }

  const halves = address.split("::")
  if (halves.length > 2) return

  const [head = "", tail = ""] = halves
  const headGroups = head ? head.split(":") : []
  const tailGroups = tail ? tail.split(":") : []
  const groupCount = headGroups.length + tailGroups.length

  // Without "::" the address needs all 8 groups. With it, "::" stands for at least one group.
  if (halves.length === 1 ? groupCount !== 8 : groupCount > 7) return
  if (![...headGroups, ...tailGroups].every(group => IPV6_GROUP.test(group))) return

  const groups = [...headGroups, ...Array<string>(8 - groupCount).fill("0"), ...tailGroups].map(
    group => Number.parseInt(group, 16),
  )

  return groups.flatMap(group => [group >> 8, group & 0xff])
}

/** Map IPv4 to `::ffff:a.b.c.d` so both spellings compare equal. */
function parseIp(value: string) {
  const ipv4 = parseIpv4(value)
  if (ipv4) return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xff, ...ipv4]

  return parseIpv6(value)
}

/** Accepts IPv4 and IPv6. Rejects leading zeros in IPv4 and zone IDs such as `%eth0`. */
export function isIp(value: string): boolean {
  return parseIp(value) !== undefined
}

/**
 * Tests membership in a CIDR range such as `192.0.2.0/24` or `2001:db8::/32`.
 * IPv4 and its mapped IPv6 form match either way. Malformed input returns false.
 */
export function isIpInRange(ip: string, cidr: string): boolean {
  const [network = "", prefix = "", ...rest] = cidr.split("/")
  if (rest.length || !/^\d{1,3}$/.test(prefix)) return false

  const ipBytes = parseIp(ip)
  const networkBytes = parseIp(network)
  if (!ipBytes || !networkBytes) return false

  // The mapped IPv4 prefix starts after the 96 bits of `::ffff:`.
  const bits = Number(prefix) + (IPV4.test(network) ? 96 : 0)
  if (bits > 128) return false

  const fullBytes = Math.floor(bits / 8)

  for (let index = 0; index < fullBytes; index++) {
    if (ipBytes[index] !== networkBytes[index]) return false
  }

  const remainingBits = bits % 8
  if (!remainingBits) return true

  const mask = (0xff << (8 - remainingBits)) & 0xff
  return ((ipBytes[fullBytes] ?? 0) & mask) === ((networkBytes[fullBytes] ?? 0) & mask)
}

/** Checks IPv4, IPv6 and mapped IPv4 addresses against {@link CLOUDFLARE_IP_RANGES}. */
export function isCloudflareIp(ip: string): boolean {
  return CLOUDFLARE_IP_RANGES.some(range => isIpInRange(ip, range))
}

/** IPv4 ranges also cover their IPv4-mapped IPv6 forms via {@link isIpInRange}. */
const NON_PUBLIC_IP_RANGES: readonly string[] = [
  "0.0.0.0/8", // "This network"
  "10.0.0.0/8", // Private
  "100.64.0.0/10", // Shared address space (carrier-grade NAT)
  "127.0.0.0/8", // Loopback
  "169.254.0.0/16", // Link-local, including cloud metadata at 169.254.169.254
  "172.16.0.0/12", // Private
  "192.0.0.0/24", // IETF protocol assignments
  "192.0.2.0/24", // Documentation (TEST-NET-1)
  "192.168.0.0/16", // Private
  "198.18.0.0/15", // Benchmarking
  "198.51.100.0/24", // Documentation (TEST-NET-2)
  "203.0.113.0/24", // Documentation (TEST-NET-3)
  "224.0.0.0/4", // Multicast
  "240.0.0.0/4", // Reserved, including broadcast 255.255.255.255
  "::/96", // Unspecified, loopback and IPv4-compatible
  "::ffff:0:0:0/96", // IPv4-translated
  "64:ff9b::/96", // NAT64
  "64:ff9b:1::/48", // Local-use NAT64
  "100::/64", // Discard-only
  "2001::/23", // IETF protocol assignments, including Teredo
  "2001:db8::/32", // Documentation
  "2002::/16", // 6to4
  "fc00::/7", // Unique local
  "fe80::/10", // Link-local
  "fec0::/10", // Site-local (deprecated)
  "ff00::/8", // Multicast
]

/**
 * Rejects private and special ranges, malformed addresses, IPv6 zone IDs and short
 * or octal IPv4 forms. To guard against server-side request forgery, check every
 * resolved address before a fetch and connect to a checked address.
 * @example
 * isPublicIp("93.184.216.34") // true
 * isPublicIp("::ffff:127.0.0.1") // false
 */
export function isPublicIp(ip: string): boolean {
  if (!isIp(ip)) return false

  return !NON_PUBLIC_IP_RANGES.some(range => isIpInRange(ip, range))
}

export type ClientIpSource = "cf-connecting-ip" | "x-forwarded-for" | "x-real-ip" | "socket"

export interface ClientIp {
  ip: string
  source: ClientIpSource
}

/** Reads one request header by its lowercase name. */
export type HeaderReader = (name: string) => string | null | undefined

export interface GetClientIpOptions {
  /** Off by default. Trusts `cf-connecting-ip` only from Cloudflare because clients can forge it. */
  trust?: "cloudflare"
  /**
   * Read `x-forwarded-for` from the right. A count selects that many hops back,
   * or the first entry if the chain is shorter. With addresses or CIDR ranges,
   * the socket must be trusted. Skip trusted hops and take the first untrusted
   * address, falling back to the first entry if all are trusted.
   */
  trustedProxies?: number | readonly string[]
  /** Pass the TCP peer or `undefined` if unknown. A range list requires a trusted peer. */
  socketAddress?: string | null
}

const IPV4_MAPPED_PREFIX = "::ffff:"

/** Node can report an IPv4 peer as `::ffff:1.2.3.4`. */
function normalizeClientIp(value: string): string {
  const trimmed = value.trim()
  return trimmed.toLowerCase().startsWith(IPV4_MAPPED_PREFIX) && trimmed.includes(".")
    ? trimmed.slice(IPV4_MAPPED_PREFIX.length)
    : trimmed
}

function parseClientIp(value: string | null | undefined): string | undefined {
  const ip = value ? normalizeClientIp(value) : ""
  return isIp(ip) ? ip : undefined
}

function toHeaderReader(headers: Headers | HeaderReader): HeaderReader {
  return typeof headers === "function" ? headers : name => headers.get(name)
}

function isInRanges(ip: string, ranges: readonly string[]): boolean {
  return ranges.some(range =>
    range.includes("/") ? isIpInRange(ip, range) : parseClientIp(range) === ip,
  )
}

function findForwardedIp(
  readHeader: HeaderReader,
  trustedProxies: number | readonly string[],
  socket: string | undefined,
): string | undefined {
  const hops = compact((readHeader("x-forwarded-for") ?? "").split(",").map(normalizeClientIp))

  if (typeof trustedProxies === "number") {
    return trustedProxies > 0
      ? parseClientIp(hops[Math.max(hops.length - trustedProxies, 0)])
      : undefined
  }

  // Without a trusted socket peer, the client could have supplied the entire header.
  if (!trustedProxies.length || !socket || !isInRanges(socket, trustedProxies)) return

  return parseClientIp(hops.findLast(hop => !isInRanges(hop, trustedProxies)) ?? hops[0])
}

function resolveStrictClientIp(
  readHeader: HeaderReader,
  options: GetClientIpOptions,
): ClientIp | undefined {
  const socket = parseClientIp(options.socketAddress)
  const forwarded = findForwardedIp(readHeader, options.trustedProxies ?? 0, socket)
  const peer = forwarded ?? socket

  if (options.trust === "cloudflare" && peer && isCloudflareIp(peer)) {
    const visitor = parseClientIp(readHeader("cf-connecting-ip"))
    if (visitor) return { ip: visitor, source: "cf-connecting-ip" }
  }

  if (forwarded) return { ip: forwarded, source: "x-forwarded-for" }
  if (socket) return { ip: socket, source: "socket" }
}

/** Only the last entry comes from the proxy. The client can supply earlier entries. */
function resolveProxiedClientIp(
  readHeader: HeaderReader,
  options: GetClientIpOptions,
): ClientIp | undefined {
  const peer = readHeader("x-forwarded-for")?.split(",").at(-1)?.trim()

  if (options.trust === "cloudflare" && peer && isCloudflareIp(peer)) {
    const visitor = readHeader("cf-connecting-ip")?.trim()
    if (visitor && isIp(visitor)) return { ip: visitor, source: "cf-connecting-ip" }
  }

  if (peer && isIp(peer)) return { ip: peer, source: "x-forwarded-for" }

  const realIp = readHeader("x-real-ip")?.trim()
  if (realIp && isIp(realIp)) return { ip: realIp, source: "x-real-ip" }
}

/**
 * Returns the visitor's address and its source, or `undefined` if unknown.
 * By default, one proxy must append the peer to `x-forwarded-for`. The `x-real-ip`
 * fallback is safe only if the proxy overwrites it.
 *
 * Passing `trustedProxies` or `socketAddress`, even as `undefined`, restricts
 * forwarded addresses to trusted hops, falls back to the socket and ignores `x-real-ip`.
 * With `trust: "cloudflare"`, a Cloudflare peer's `cf-connecting-ip` takes precedence.
 * @example
 * resolveClientIp(request.headers, { trust: "cloudflare", trustedProxies: 1 })
 * resolveClientIp(request.headers, { trustedProxies: ["10.0.0.0/8"], socketAddress: peer })
 */
export function resolveClientIp(
  headers: Headers | HeaderReader,
  options: GetClientIpOptions = {},
): ClientIp | undefined {
  const readHeader = toHeaderReader(headers)
  // An unknown socket (`socketAddress: undefined`) must still select strict mode.
  const isStrict = "trustedProxies" in options || "socketAddress" in options

  return isStrict
    ? resolveStrictClientIp(readHeader, options)
    : resolveProxiedClientIp(readHeader, options)
}

/**
 * Returns the address from {@link resolveClientIp} or `undefined` if unknown.
 * The default assumes one proxy that appends to `x-forwarded-for` and overwrites `x-real-ip`.
 * @example
 * getClientIp(request.headers) ?? "127.0.0.1"
 * getClientIp(request.headers, { trust: "cloudflare" })
 */
export function getClientIp(
  headers: Headers | HeaderReader,
  options?: GetClientIpOptions,
): string | undefined {
  return resolveClientIp(headers, options)?.ip
}
