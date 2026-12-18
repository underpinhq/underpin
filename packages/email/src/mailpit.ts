import { parseAddress, toAddressList } from "./address.js"
import type { EmailMessage, EmailSendResult, EmailTransport } from "./index.js"

export interface MailpitTransportOptions {
  // Mailpit web URL, such as `http://localhost:8025`.
  url: string
  // After 10 seconds by default, the send counts as unconfirmed.
  timeoutMs?: number
}

interface MailpitAddress {
  Email: string
  Name?: string
}

// Use the same tag header SES reads in raw and SMTP messages.
const TAGS_HEADER = "X-SES-MESSAGE-TAGS"

const DEFAULT_TIMEOUT_MS = 10_000

function parseMailpitAddress(address: string): MailpitAddress {
  const { email, name } = parseAddress(address)

  return name === undefined ? { Email: email } : { Email: email, Name: name }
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

function toMailpitPayload(message: EmailMessage): Record<string, unknown> {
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

// Capture mail in Mailpit for development and tests without delivering it to recipients.
export function createMailpitTransport({
  url,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: MailpitTransportOptions): EmailTransport {
  const endpoint = new URL("api/v1/send", url.endsWith("/") ? url : `${url}/`)

  async function send(message: EmailMessage): Promise<EmailSendResult> {
    if (message.scheduledAt !== undefined) {
      return {
        status: "rejected",
        error: { code: "invalid-message", message: "Mailpit cannot schedule an email." },
      }
    }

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
