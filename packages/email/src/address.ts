import type { EmailMessage, EmailMessageInput } from "./index.js"

export interface NamedAddress {
  email: string
  name?: string
}

export type Address = string | NamedAddress

export type Addresses = Address | readonly Address[]

// Characters that RFC 5322 allows in an unquoted display name: `atext` plus spaces.
const UNQUOTED_NAME = /^[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~ ]+$/

// Printable ASCII and spaces. Anything else needs an encoded word.
const PRINTABLE_ASCII = /^[\x20-\x7E]*$/

// An encoded word is at most 75 characters (RFC 2047, section 2). The `=?UTF-8?B?` prefix and
// `?=` suffix take 12, which leaves 63 for base64, or 45 bytes of UTF-8 in whole 3-byte groups.
const MAX_ENCODED_WORD_BYTES = 45

const encoder = new TextEncoder()

function toEncodedWords(name: string): string {
  const words: string[] = []
  let chunk = ""

  // Split on code points, so a multibyte character never straddles two words.
  for (const character of name) {
    if (encoder.encode(chunk + character).length > MAX_ENCODED_WORD_BYTES) {
      words.push(chunk)
      chunk = ""
    }

    chunk += character
  }

  words.push(chunk)

  return words.map(word => `=?UTF-8?B?${Buffer.from(word, "utf8").toString("base64")}?=`).join(" ")
}

// Formats a display name as an RFC 5322 phrase: plain when it is safe, quoted when it holds
// specials such as commas or quotes, and as RFC 2047 encoded words when it holds non-ASCII text.
export function formatDisplayName(name: string): string {
  // Line breaks and other control characters would end the header early, so they become spaces.
  // oxlint-disable-next-line no-control-regex
  const normalized = name.replace(/[\x00-\x1F\x7F]+/g, " ").trim()

  if (!normalized) {
    return ""
  }

  if (!PRINTABLE_ASCII.test(normalized)) {
    return toEncodedWords(normalized)
  }

  if (UNQUOTED_NAME.test(normalized) && !normalized.includes("=?")) {
    return normalized
  }

  return `"${normalized.replace(/["\\]/g, "\\$&")}"`
}

const ENCODED_WORD = /=\?UTF-8\?B\?([A-Za-z0-9+/=]*)\?=/g

// Reverses `formatDisplayName`: unquotes a quoted name and decodes RFC 2047 encoded words.
function parseDisplayName(name: string): string {
  const trimmed = name.trim()

  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\(.)/g, "$1")
  }

  return trimmed
    .replace(/\?=\s+=\?/g, "?==?")
    .replace(ENCODED_WORD, (_, base64: string) => Buffer.from(base64, "base64").toString("utf8"))
}

// Splits a formatted address back into its email and its decoded name, for a transport whose API
// takes them apart.
export function parseAddress(address: string): NamedAddress {
  const match = /^(.*)<([^<>]+)>\s*$/.exec(address)

  if (!match) {
    return { email: address.trim() }
  }

  const name = parseDisplayName(match[1] ?? "")
  const email = (match[2] ?? "").trim()

  return name ? { email, name } : { email }
}

function formatAddress(address: Address): string {
  if (typeof address === "string") {
    return address
  }

  // The types forbid it, but a sender built from a missing environment variable gets here.
  if (typeof address?.email !== "string") {
    throw new TypeError("An address needs an email.")
  }

  const name = address.name === undefined ? "" : formatDisplayName(address.name)

  return name && address.email.trim() ? `${name} <${address.email}>` : address.email
}

function isAddressList(addresses: Addresses): addresses is readonly Address[] {
  return Array.isArray(addresses)
}

function formatAddresses(addresses: Addresses): string | string[] {
  return isAddressList(addresses) ? addresses.map(formatAddress) : formatAddress(addresses)
}

export function toAddressList(addresses: Addresses | undefined): string[] | undefined {
  if (addresses === undefined) {
    return
  }

  return isAddressList(addresses) ? addresses.map(formatAddress) : [formatAddress(addresses)]
}

// Turns every named address into a header string, so a transport only ever sees strings.
export function formatMessage(message: EmailMessageInput): EmailMessage {
  const { from, to, replyTo, cc, bcc, ...content } = message

  return {
    ...content,
    from: formatAddress(from),
    to: formatAddresses(to),
    ...(replyTo !== undefined && { replyTo: formatAddresses(replyTo) }),
    ...(cc !== undefined && { cc: formatAddresses(cc) }),
    ...(bcc !== undefined && { bcc: formatAddresses(bcc) }),
  }
}
