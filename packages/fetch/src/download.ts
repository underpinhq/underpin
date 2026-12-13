import { lookup as dnsLookup } from "node:dns"
import { type IncomingMessage, request as httpRequest } from "node:http"
import { request as httpsRequest } from "node:https"
import type { LookupFunction } from "node:net"
import { formatBytes } from "@underpin/utils/files"
import { timeoutSignal } from "@underpin/utils/helpers"
import { isIp, isPublicIp } from "@underpin/utils/http"
import { SECOND_MS } from "@underpin/utils/time"

/** Default redirect limit for {@link downloadPublicUrl}. */
export const MAX_REDIRECTS = 3

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

// Never forward credentials or the original Host header to another origin.
const ORIGIN_HEADERS = new Set(["authorization", "cookie", "proxy-authorization", "host"])

function withoutOriginHeaders(headers: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers).filter(([name]) => !ORIGIN_HEADERS.has(name.toLowerCase())),
  )
}

/** A single private address blocks the whole download, including redirects. */
export class PrivateAddressError extends Error {
  constructor() {
    super("The URL points to a private network")
    this.name = "PrivateAddressError"
  }
}

/** The declared or streamed body size exceeds `maxBytes`. */
export class DownloadTooLargeError extends Error {
  readonly maxBytes: number

  constructor(maxBytes: number) {
    super(`The file exceeds the ${formatBytes(maxBytes)} limit`)
    this.name = "DownloadTooLargeError"
    this.maxBytes = maxBytes
  }
}

/** A non-2xx response without a redirect to follow. */
export class HttpStatusError extends Error {
  readonly status: number
  /** URL that returned the error status, after redirects. */
  readonly url: URL | undefined

  constructor(status: number, url?: URL) {
    super(`HTTP ${status}`)
    this.name = "HttpStatusError"
    this.status = status
    this.url = url
  }
}

export interface ResolvedAddress {
  address: string
  family: number
}

/** Return every address so the guard can reject mixed public and private answers. */
export type Resolver = (hostname: string) => Promise<ResolvedAddress[]>

export interface DownloadOptions {
  /** Stops the download as soon as `content-length` or the streamed byte count exceeds this limit. */
  maxBytes: number
  /** Use `HEAD` to follow redirects and get the final URL with an empty body. Defaults to `GET`. */
  method?: "GET" | "HEAD"
  /** Milliseconds for the whole download, including redirects. Defaults to 30,000. */
  timeout?: number
  /** Defaults to {@link MAX_REDIRECTS}. */
  maxRedirects?: number
  /**
   * Requests always use `accept-encoding: identity` to keep the byte count exact.
   * Cross-origin redirects drop `authorization`, `cookie`, `proxy-authorization` and `host`.
   */
  headers?: Record<string, string>
  /** Can abort the download before the timeout. */
  signal?: AbortSignal
}

export interface Download {
  body: Uint8Array
  /** Server-reported type or an empty string if missing. Check the bytes before trusting it. */
  contentType: string
  /** Final URL after redirects. */
  url: URL
}

export interface Guard {
  resolve: Resolver
  isAllowed: (address: string) => boolean
}

function systemResolver(hostname: string): Promise<ResolvedAddress[]> {
  return new Promise((resolve, reject) => {
    dnsLookup(hostname, { all: true }, (error, addresses) => {
      if (error) reject(error)
      else resolve(addresses)
    })
  })
}

const defaultGuard: Guard = { resolve: systemResolver, isAllowed: isPublicIp }

// URL.hostname includes brackets around IPv6 addresses.
function toHost(url: URL): string {
  return url.hostname.replace(/^\[|\]$/g, "")
}

/**
 * Rejects credentials, protocols other than HTTP and HTTPS, and disallowed IP literals.
 * This check skips DNS. Use {@link downloadPublicUrl} to guard against DNS rebinding.
 * @param isAllowed - Checks literal IP addresses. Defaults to `isPublicIp`.
 */
export function assertPublicUrl(url: URL, isAllowed: Guard["isAllowed"] = isPublicIp): void {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https URLs are allowed")
  }

  if (url.username || url.password) {
    throw new Error("URLs with credentials are not allowed")
  }

  const host = toHost(url)
  if (isIp(host) && !isAllowed(host)) throw new PrivateAddressError()
}

// A second lookup could return a private address. Connect using only the answers checked here.
function createLookup(guard: Guard): LookupFunction {
  return (hostname, options, callback) => {
    guard.resolve(hostname).then(
      addresses => {
        if (!addresses.length || !addresses.every(({ address }) => guard.isAllowed(address))) {
          callback(new PrivateAddressError(), "", 4)
          return
        }

        // IPv4 first, as a server may have no route to IPv6.
        const family = options.family
        const usable = (
          family ? addresses.filter(address => address.family === family) : addresses
        ).toSorted((left, right) => left.family - right.family)

        if (options.all) {
          callback(null, usable)
          return
        }

        const [first] = usable
        if (first) {
          callback(null, first.address, first.family)
          return
        }

        const error = Object.assign(new Error(`${hostname} has no IPv${family} address`), {
          code: "ENOTFOUND",
        })
        callback(error, "", 4)
      },
      error => callback(error, "", 4),
    )
  }
}

function requestOnce(
  url: URL,
  method: "GET" | "HEAD",
  headers: Record<string, string>,
  guard: Guard,
  signal: AbortSignal,
): Promise<IncomingMessage> {
  const request = url.protocol === "https:" ? httpsRequest : httpRequest

  return new Promise((resolve, reject) => {
    const clientRequest = request(
      url,
      {
        method,
        lookup: createLookup(guard),
        signal,
        // Force a fresh address check even on same-host redirects.
        agent: false,
        headers: {
          "user-agent": "Mozilla/5.0 (compatible)",
          ...headers,
          "accept-encoding": "identity",
        },
      },
      resolve,
    )

    clientRequest.on("error", reject)
    clientRequest.end()
  })
}

async function readBody(response: IncomingMessage, maxBytes: number): Promise<Uint8Array> {
  if (Number(response.headers["content-length"]) > maxBytes) {
    response.destroy()
    throw new DownloadTooLargeError(maxBytes)
  }

  const chunks: Buffer[] = []
  let size = 0

  for await (const chunk of response as AsyncIterable<Buffer>) {
    size += chunk.length

    if (size > maxBytes) {
      response.destroy()
      throw new DownloadTooLargeError(maxBytes)
    }

    chunks.push(chunk)
  }

  return new Uint8Array(Buffer.concat(chunks))
}

export async function download(
  url: string | URL,
  options: DownloadOptions,
  guard: Guard,
): Promise<Download> {
  const {
    maxBytes,
    method = "GET",
    timeout = 30 * SECOND_MS,
    maxRedirects = MAX_REDIRECTS,
  } = options
  let headers = options.headers ?? {}
  const signal = timeoutSignal(timeout, options.signal)

  let current = new URL(url)

  for (let hop = 0; hop <= maxRedirects; hop++) {
    assertPublicUrl(current, guard.isAllowed)

    const response = await requestOnce(current, method, headers, guard, signal)
    const status = response.statusCode ?? 0
    const location = response.headers.location

    if (REDIRECT_STATUSES.has(status) && location) {
      response.resume()
      const next = new URL(location, current)
      if (next.origin !== current.origin) headers = withoutOriginHeaders(headers)
      current = next
      continue
    }

    if (status < 200 || status >= 300) {
      response.resume()
      throw new HttpStatusError(status, current)
    }

    const contentType = response.headers["content-type"] ?? ""

    // A HEAD response has no body, whatever its `content-length` says.
    if (method === "HEAD") {
      response.resume()
      return { body: new Uint8Array(), contentType, url: current }
    }

    return { body: await readBody(response, maxBytes), contentType, url: current }
  }

  throw new Error("Too many redirects")
}

/**
 * Download a user-supplied URL on the server. Every resolved address must be public
 * at connection time, including on each redirect.
 *
 * @throws {PrivateAddressError} A host points to a private address.
 * @throws {DownloadTooLargeError} The body exceeds `maxBytes`.
 * @throws {HttpStatusError} The final response has a non-2xx status.
 * @example
 * const { body, contentType } = await downloadPublicUrl(imageUrl, { maxBytes: 5 * 1024 * 1024 })
 */
export function downloadPublicUrl(url: string | URL, options: DownloadOptions): Promise<Download> {
  return download(url, options, defaultGuard)
}
