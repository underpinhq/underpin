import type { EmailMessage, EmailMessageInput } from "./index.js"

export interface NamedAddress {
  email: string
  name?: string
}

export type Address = string | NamedAddress

export type Addresses = Address | readonly Address[]

// RFC 5322 permits `atext` and spaces in unquoted display names.
const UNQUOTED_NAME = /^[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~ ]+$/

const PRINTABLE_ASCII = /^[\x20-\x7E]*$/

// RFC 2047 leaves 63 of 75 characters for base64 after the wrapper. That fits 15 complete
// groups of 4 characters, or 45 UTF-8 bytes.
const MAX_ENCODED_WORD_BYTES = 45

const encoder = new TextEncoder()

function toEncodedWords(name: string): string {
  const words: string[] = []
  let chunk = ""

  // Keep each UTF-8 code point in one encoded word.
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

export function formatDisplayName(name: string): string {
  // Control characters could end the header early.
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

function parseDisplayName(name: string): string {
  const trimmed = name.trim()

  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\(.)/g, "$1")
  }

  return trimmed
    .replace(/\?=\s+=\?/g, "?==?")
    .replace(ENCODED_WORD, (_, base64: string) => Buffer.from(base64, "base64").toString("utf8"))
}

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

  // A missing environment variable can leave a typed sender without an email.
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
