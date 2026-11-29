import { toAddressList } from "./address.js"
import type { EmailMessage, EmailSendResult, EmailTransport } from "./index.js"

export interface MailpitTransportOptions {
  // The Mailpit web address, such as `http://localhost:8025`.
  url: string
  // Milliseconds to wait for Mailpit before the send counts as unconfirmed. Defaults to 10 seconds.
  timeoutMs?: number
}

interface MailpitAddress {
  Email: string
  Name?: string
}

// SES reads message tags from this header when a message carries no `EmailTags`, so Mailpit shows
// the tags the way SES would receive them.
const TAGS_HEADER = "X-SES-MESSAGE-TAGS"

const DEFAULT_TIMEOUT_MS = 10_000

const ENCODED_WORD = /=\?UTF-8\?B\?([A-Za-z0-9+/=]*)\?=/g

// Reverses `formatDisplayName`: unquotes a quoted name and decodes RFC 2047 encoded words, so
// Mailpit encodes the name once instead of showing the encoded form.
function parseDisplayName(name: string): string {
  const trimmed = name.trim()

  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\(.)/g, "$1")
  }

  return trimmed
    .replace(/\?=\s+=\?/g, "?==?")
    .replace(ENCODED_WORD, (_, base64: string) => Buffer.from(base64, "base64").toString("utf8"))
}

function parseMailpitAddress(address: string): MailpitAddress {
  const match = /^(.*)<([^<>]+)>\s*$/.exec(address)

  if (!match) {
    return { Email: address.trim() }
  }

  const name = parseDisplayName(match[1] ?? "")
  const email = (match[2] ?? "").trim()

  return name ? { Email: email, Name: name } : { Email: email }
}

function toMailpitAddresses(
  addresses: EmailMessage["to"] | undefined,
): MailpitAddress[] | undefined {
  return toAddressList(addresses)?.map(parseMailpitAddress)
}

function toTagsHeader(tags: EmailMessage["tags"]): Record<string, string> | undefined {
  const entries = Object.entries(tags ?? {})

  if (!entries.length) {
    return
  }

  return { [TAGS_HEADER]: entries.map(([name, value]) => `${name}=${value}`).join(", ") }
}

// The body Mailpit's send API (`POST /api/v1/send`) takes.
export function toMailpitPayload(message: EmailMessage): Record<string, unknown> {
  const headers = { ...toTagsHeader(message.tags), ...message.headers }

  return {
    From: parseMailpitAddress(message.from),
    To: toMailpitAddresses(message.to),
    Cc: toMailpitAddresses(message.cc),
    // Mailpit takes Bcc recipients as bare addresses.
    Bcc: toMailpitAddresses(message.bcc)?.map(address => address.Email),
    ReplyTo: toMailpitAddresses(message.replyTo),
    Subject: message.subject,
    HTML: message.html,
    Text: message.text,
    ...(Object.keys(headers).length > 0 && { Headers: headers }),
  }
}

function getUnconfirmed(url: string, httpStatusCode?: number): EmailSendResult {
  return {
    status: "ambiguous",
    error: {
      code: "send-unconfirmed",
      message: `Mailpit did not confirm the send. Check that it runs at ${url}.`,
      ...(httpStatusCode !== undefined && { httpStatusCode }),
    },
  }
}

// A transport for local development and tests that posts each email to Mailpit's send API.
// Mailpit keeps the email in its inbox and delivers nothing.
export function createMailpitTransport({
  url,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: MailpitTransportOptions): EmailTransport {
  const endpoint = new URL("api/v1/send", url.endsWith("/") ? url : `${url}/`)

  async function send(message: EmailMessage): Promise<EmailSendResult> {
    let response: Response

    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toMailpitPayload(message)),
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch {
      return getUnconfirmed(url)
    }

    if (response.status === 400) {
      return {
        status: "rejected",
        error: {
          code: "invalid-message",
          message: "Mailpit refused the email.",
          httpStatusCode: response.status,
        },
      }
    }

    if (!response.ok) {
      return getUnconfirmed(url, response.status)
    }

    const body = (await response.json().catch(() => ({}))) as { ID?: unknown }

    if (typeof body.ID === "string" && body.ID) {
      return { status: "accepted", messageId: body.ID }
    }

    return {
      status: "ambiguous",
      error: {
        code: "missing-message-id",
        message: "Mailpit returned a success response without a message ID.",
      },
    }
  }

  return { send }
}
