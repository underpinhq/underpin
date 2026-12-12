import { readFileSync } from "node:fs"
import { readFile } from "node:fs/promises"
import type { ClientIpSource } from "@underpin/utils/http"
import { type CityResponse, Reader } from "maxmind"
import { lru } from "tiny-lru"

/** Unknown text fields use empty strings. Unknown coordinates use `null`. */
export interface GeoLocation {
  /** ISO 3166-1 alpha-2 code, such as "PL". */
  country: string
  /** ISO 3166-2 subdivision without the country prefix, such as "14" or "ENG". */
  region: string
  /** The English city name. */
  city: string
  latitude: number | null
  longitude: number | null
}

export interface GeoDatabase {
  /**
   * Returns `null` for invalid or unknown IPv4 and IPv6 addresses.
   * Country databases populate only the country field.
   */
  lookup(ip: string): GeoLocation | null
  /** Returns the ISO 3166-1 alpha-2 code or an empty string for invalid or unknown addresses. */
  lookupCountry(ip: string): string
}

// XX and ZZ mean unknown. Cloudflare uses T1 for Tor exit nodes.
const PSEUDO_COUNTRIES = new Set(["XX", "ZZ", "T1"])

/** Trims and uppercases two-letter codes. Returns "" for missing or malformed codes, XX, ZZ and T1. */
export function sanitizeCountry(code: string | null | undefined): string {
  const upper = code?.trim().toUpperCase() ?? ""
  if (PSEUDO_COUNTRIES.has(upper) || !/^[A-Z]{2}$/.test(upper)) return ""

  return upper
}

function readCountry(record: CityResponse | null): string {
  return sanitizeCountry(record?.country?.iso_code ?? record?.registered_country?.iso_code)
}

function toGeoLocation(record: CityResponse): GeoLocation {
  return {
    country: readCountry(record),
    region: record.subdivisions?.[0]?.iso_code ?? "",
    city: record.city?.names?.en ?? "",
    latitude: record.location?.latitude ?? null,
    longitude: record.location?.longitude ?? null,
  }
}

// Match the default cache size of `maxmind.open`.
const CACHE_SIZE = 10_000

function createGeoDatabase(file: Buffer): GeoDatabase {
  const reader = new Reader<CityResponse>(file, { cache: lru(CACHE_SIZE) })

  function find(ip: string): CityResponse | null {
    try {
      return ip ? reader.get(ip) : null
    } catch {
      // The reader throws on malformed addresses.
      return null
    }
  }

  return {
    lookup(ip) {
      const record = find(ip)
      return record ? toGeoLocation(record) : null
    },
    lookupCountry(ip) {
      return readCountry(find(ip))
    },
  }
}

/**
 * Load your own MaxMind or DB-IP Country or City MMDB file once at startup.
 * The entire file stays in memory with a cache of 10,000 decoded records.
 * @throws If the file is missing or invalid.
 * @example
 * const geo = openGeoDatabase("data/GeoLite2-City.mmdb")
 * geo.lookup("81.2.69.142") // { country: "GB", region: "ENG", city: "London", ... }
 */
export function openGeoDatabase(path: string): GeoDatabase {
  return createGeoDatabase(readFileSync(path))
}

/**
 * Refresh a running server's database without blocking on the file read.
 * Accepts the same files as {@link openGeoDatabase}. Missing or invalid files reject the promise.
 * @example
 * geo = await loadGeoDatabase("data/GeoLite2-City.mmdb")
 */
export async function loadGeoDatabase(path: string): Promise<GeoDatabase> {
  return createGeoDatabase(await readFile(path))
}

/**
 * Anyone can send `cf-ipcountry`. Pass the source from `resolveClientIp` in `@underpin/utils/http`.
 * Returns the sanitized country only for `cf-connecting-ip`, otherwise "".
 */
export function getEdgeCountry(headers: Headers, ipSource: ClientIpSource | undefined): string {
  if (ipSource !== "cf-connecting-ip") return ""

  return sanitizeCountry(headers.get("cf-ipcountry"))
}

/**
 * Prefer the edge country. Keep database details only when the countries agree or the edge
 * country is empty. If neither source has a location, all fields are empty or null.
 * @example
 * const location = resolveGeo(getEdgeCountry(request.headers, client.source), geo.lookup(client.ip))
 */
export function resolveGeo(edgeCountry: string, ipGeo: GeoLocation | null): GeoLocation {
  const matchingIpGeo = !edgeCountry || ipGeo?.country === edgeCountry ? ipGeo : null

  return {
    country: edgeCountry || (ipGeo?.country ?? ""),
    region: matchingIpGeo?.region ?? "",
    city: matchingIpGeo?.city ?? "",
    latitude: matchingIpGeo?.latitude ?? null,
    longitude: matchingIpGeo?.longitude ?? null,
  }
}
