import {
  downloadPublicUrl,
  DownloadTooLargeError,
  HttpStatusError,
  PrivateAddressError,
} from "@underpin/fetch"
import { isHostname, normalizeHostname } from "@underpin/utils/http"
import { SECOND_MS } from "@underpin/utils/time"

export interface Favicon {
  body: Uint8Array
  /** Detected from the bytes, regardless of the server's `Content-Type` header. */
  contentType: string
}

export interface FaviconProvider {
  name: string
  /** Return `null` for a cacheable miss. Reject on outages, rate limits and timeouts. */
  find(hostname: string, signal?: AbortSignal): Promise<Favicon | null>
}

const MAX_ICON_BYTES = 128 * 1024

const DEFAULT_TIMEOUT_MS = 4 * SECOND_MS

// A timeout or rate limit gives us no reason to cache a miss.
function isMissingStatus(status: number): boolean {
  return status >= 400 && status < 500 && status !== 408 && status !== 429
}

function hasBytesAt(body: Uint8Array, bytes: number[], offset = 0): boolean {
  return bytes.every((byte, index) => body[offset + index] === byte)
}

/**
 * Reads the media type from the image signature. Unsupported formats return `undefined`.
 * SVG is excluded because it can contain scripts.
 */
export function findImageType(body: Uint8Array): string | undefined {
  if (hasBytesAt(body, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png"
  if (hasBytesAt(body, [0x00, 0x00, 0x01, 0x00])) return "image/x-icon"
  if (hasBytesAt(body, [0x47, 0x49, 0x46, 0x38])) return "image/gif"
  if (hasBytesAt(body, [0xff, 0xd8, 0xff])) return "image/jpeg"
  if (hasBytesAt(body, [0x52, 0x49, 0x46, 0x46]) && hasBytesAt(body, [0x57, 0x45, 0x42, 0x50], 8)) {
    return "image/webp"
  }
}

/**
 * Extracts a lowercase hostname from a domain, URL or `host:port` pair.
 * Returns `undefined` for IP addresses, single labels like `localhost` and invalid hosts.
 */
export function parseFaviconHost(domainOrUrl: string): string | undefined {
  const trimmed = domainOrUrl.trim()
  if (!trimmed) return

  let hostname: string

  try {
    hostname = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
      .hostname
  } catch {
    return
  }

  const host = normalizeHostname(hostname)
  return isHostname(host) ? host : undefined
}

function toFavicon(body: Uint8Array, maxBytes: number): Favicon | null {
  const contentType = findImageType(body)
  return contentType && body.byteLength <= maxBytes ? { body, contentType } : null
}

export interface ProviderOptions {
  /** The largest icon to accept, in bytes. Defaults to 128 KB. */
  maxBytes?: number
  /** The time limit in milliseconds. Defaults to 4 seconds. */
  timeout?: number
  /** Custom downloads must preserve the address checks in `downloadPublicUrl`. */
  download?: typeof downloadPublicUrl
}

async function downloadIcon(
  url: string,
  options: ProviderOptions,
  signal: AbortSignal | undefined,
): Promise<Favicon | null> {
  const {
    maxBytes = MAX_ICON_BYTES,
    timeout = DEFAULT_TIMEOUT_MS,
    download = downloadPublicUrl,
  } = options

  try {
    const { body } = await download(url, {
      maxBytes,
      timeout,
      signal,
      headers: { accept: "image/*" },
    })
    return toFavicon(body, maxBytes)
  } catch (error) {
    const isMiss =
      error instanceof PrivateAddressError ||
      error instanceof DownloadTooLargeError ||
      (error instanceof HttpStatusError && isMissingStatus(error.status))

    if (isMiss) return null
    throw error
  }
}

function isUnknownHost(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOTFOUND"
}

/**
 * Fetches `/favicon.ico` without sharing the hostname with an icon service.
 * Every address must be public, including redirects.
 */
export function directProvider(options: ProviderOptions = {}): FaviconProvider {
  return {
    name: "direct",
    async find(hostname, signal) {
      try {
        return await downloadIcon(`https://${hostname}/favicon.ico`, options, signal)
      } catch (error) {
        // An unknown site is a miss. An unreachable icon service is a provider failure.
        if (isUnknownHost(error)) return null
        throw error
      }
    },
  }
}

export interface GoogleProviderOptions extends ProviderOptions {
  /** The icon size in pixels. Defaults to 64. */
  size?: number
}

/**
 * Treats Google's grey globe (404) as a miss.
 * Serve the icon from your server so browsers never contact Google.
 */
export function googleProvider(options: GoogleProviderOptions = {}): FaviconProvider {
  const { size = 64 } = options

  return {
    name: "google",
    find(hostname, signal) {
      const url = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=${size}`
      return downloadIcon(url, options, signal)
    },
  }
}

export interface LogoDevProviderOptions extends ProviderOptions {
  /** The logo.dev publishable key (`pk_...`). */
  token: string
  /** Size in pixels. Omit to use logo.dev's default (128). */
  size?: number
}

/**
 * Requests `fallback=404` to skip generated monograms.
 * Serve the icon from your server to keep the key out of client requests.
 */
export function logoDevProvider(options: LogoDevProviderOptions): FaviconProvider {
  const { token, size } = options

  return {
    name: "logo.dev",
    find(hostname, signal) {
      const query = new URLSearchParams({ token, format: "png", fallback: "404" })
      if (size) {
        query.set("size", String(size))
      }

      return downloadIcon(
        `https://img.logo.dev/${encodeURIComponent(hostname)}?${query}`,
        options,
        signal,
      )
    },
  }
}

/**
 * Tries providers in order and returns the first icon. Invalid hosts return `null`
 * without a lookup (see {@link parseFaviconHost}).
 *
 * If every provider misses, you can cache the `null` result. If any provider fails and
 * none finds an icon, the lookup rejects with `AggregateError`. The abort signal goes
 * to each provider. Cancellation errors pass through unchanged.
 *
 * @example
 * const favicon = await findFavicon("example.com", [directProvider(), googleProvider()])
 */
export async function findFavicon(
  domainOrUrl: string,
  providers: readonly FaviconProvider[],
  signal?: AbortSignal,
): Promise<Favicon | null> {
  const hostname = parseFaviconHost(domainOrUrl)
  if (!hostname) return null

  const failures: unknown[] = []

  for (const provider of providers) {
    try {
      const favicon = await provider.find(hostname, signal)
      if (favicon) return favicon
    } catch (error) {
      if (signal?.aborted) throw error
      failures.push(error)
    }
  }

  if (failures.length) {
    throw new AggregateError(failures, `No favicon provider answered for ${hostname}`)
  }

  return null
}

export interface LandingHostOptions {
  /** The time limit in milliseconds. Defaults to 4 seconds. */
  timeout?: number
  signal?: AbortSignal
  /** Custom downloads must preserve the address checks in `downloadPublicUrl`. */
  download?: typeof downloadPublicUrl
}

/**
 * Follows a short link to find the host to query for an icon. Every hop must be public.
 * Keeps the landing host even if it refuses `HEAD`. If redirects fail, falls back to
 * the original host. Returns `undefined` if {@link parseFaviconHost} rejects the host.
 */
export async function resolveLandingHost(
  url: string,
  options: LandingHostOptions = {},
): Promise<string | undefined> {
  const { timeout = DEFAULT_TIMEOUT_MS, signal, download = downloadPublicUrl } = options

  try {
    const result = await download(url, { method: "HEAD", maxBytes: 0, timeout, signal })
    return parseFaviconHost(result.url.href)
  } catch (error) {
    const landing = error instanceof HttpStatusError ? error.url : undefined
    return parseFaviconHost(landing?.href ?? url)
  }
}
