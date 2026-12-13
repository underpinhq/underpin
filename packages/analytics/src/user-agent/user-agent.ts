import { UAParser } from "ua-parser-js"
import { applyClientHints, type ClientHints } from "./client-hints.js"
import { extensions } from "./extensions.js"
import {
  fromParserResult,
  toStoredNames,
  type ParsedUserAgent,
  type UserAgentParserResult,
} from "./names.js"

export type { ClientHints } from "./client-hints.js"
export type { ParsedUserAgent, UserAgentParserResult } from "./names.js"

/**
 * A user agent parser class such as `UAParser` from `ua-parser-js` 2.x or PRO. The app installs it
 * under its own license and passes the class in: this package never imports it.
 */
export type UserAgentParser = new (userAgent: string) => {
  getResult(): UserAgentParserResult
}

export interface ParseUserAgentOptions {
  /** A custom parser bypasses the bundled 1.x patterns and renames. Client Hints still apply. */
  parser?: UserAgentParser
}

const EMPTY: ParsedUserAgent = {
  browser: "",
  browserFamily: "",
  browserVersion: "",
  os: "",
  osVersion: "",
  deviceType: "",
  deviceVendor: "",
  deviceModel: "",
}

/**
 * Parse a `User-Agent` header. The bundled parser maps 1.x names to `ua-parser-js` 2.x names.
 * Empty input returns empty strings in every field and skips the parser.
 * @param hints - Pass `Sec-CH-UA*` headers to recover details a reduced user agent hides.
 * @example
 * parseUserAgent(request.headers.get("user-agent"), request.headers)
 * @example
 * // The free `ua-parser-js@2`, under the app's own AGPL license. A PRO class fits the same way.
 * import { UAParser } from "ua-parser-js"
 * parseUserAgent(request.headers.get("user-agent"), request.headers, { parser: UAParser })
 */
export function parseUserAgent(
  userAgent: string | null | undefined,
  hints?: ClientHints | Headers,
  options?: ParseUserAgentOptions,
): ParsedUserAgent {
  // Without an explicit value the parser can read navigator.userAgent in DOM tests.
  if (!userAgent) return { ...EMPTY }

  const Parser = options?.parser
  const parsed = Parser
    ? fromParserResult(new Parser(userAgent).getResult())
    : toStoredNames(new UAParser(userAgent, extensions).getResult())

  return hints ? applyClientHints(parsed, hints) : parsed
}
