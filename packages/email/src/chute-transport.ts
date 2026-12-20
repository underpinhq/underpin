import { setTimeout } from "node:timers/promises"
import { parseAddress, toAddressList } from "./address.js"
import type {
  EmailMessage,
  EmailRejectReason,
  EmailSendResult,
  EmailSkipReason,
  EmailTransport,
} from "./index.js"
import { isRecord } from "./internal.js"

export interface ChuteOptions {
  // Chute base URL, such as `http://chute:3000`.
  url: string
  // The transport needs `send` scope and the client needs `contacts`.
  apiKey: string
  // Workspace ID or slug.
  workspace: string
  // Per request. Defaults to 5000 ms.
  timeoutMs?: number
}

export interface ChuteTransportOptions extends ChuteOptions {
  // Retry delays in milliseconds. Defaults to `[1000, 3000, 6000]`.
  delaysMs?: readonly number[]
  sleep?: (ms: number) => Promise<unknown>
}

const DEFAULT_TIMEOUT_MS = 5000

const DEFAULT_DELAYS_MS = [1000, 3000, 6000]

// Paths are relative to the workspace. Timeouts and network failures return `undefined`.
export type ChuteRequest = (
  method: string,
  path: string,
  body?: unknown,
) => Promise<Response | undefined>

export function createChuteRequest({
  url,
  apiKey,
  workspace,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: ChuteOptions): ChuteRequest {
  const base = new URL(
    `v1/workspaces/${encodeURIComponent(workspace)}/`,
    url.endsWith("/") ? url : `${url}/`,
  )

  return async (method, path, body) => {
    try {
      return await fetch(new URL(path, base), {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          ...(body !== undefined && { "Content-Type": "application/json" }),
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch {
      return undefined
    }
  }
}

const FAILED_STATUS = "failed"

const SKIPPED_STATUS = "skipped"

function getInvalidMessageFailure(message: string, httpStatusCode?: number): EmailSendResult {
  return {
    status: "rejected",
    error: {
      code: "invalid-message",
      message,
      ...(httpStatusCode !== undefined && { httpStatusCode }),
    },
  }
}

function getUnconfirmed(httpStatusCode?: number): EmailSendResult {
  return {
    status: "ambiguous",
    error: {
      code: "send-unconfirmed",
      message: "Chute did not confirm the send.",
      ...(httpStatusCode !== undefined && { httpStatusCode }),
    },
  }
}

const SKIP_REASONS: readonly EmailSkipReason[] = ["suppressed", "unsubscribed"]

function findSkipReason(value: unknown): EmailSkipReason {
  return SKIP_REASONS.find(reason => reason === value) ?? "unknown"
}

const REJECT_REASONS: readonly EmailRejectReason[] = [
  "invalid_format",
  "no_mail_host",
  "disposable",
  "blocked",
]

export function findRejectReason(value: unknown): EmailRejectReason {
  return REJECT_REASONS.find(reason => reason === value) ?? "unknown"
}

export const ADDRESS_REJECTED_CODE = "ADDRESS_REJECTED"

// Chute supplies its own RFC 8058 headers for topic emails.
const ONE_CLICK_HEADERS = new Set(["list-unsubscribe", "list-unsubscribe-post"])

function getCustomHeaderNames(message: EmailMessage) {
  const names = Object.keys(message.headers ?? {})
  if (message.topic === undefined) return names

  return names.filter(name => !ONE_CLICK_HEADERS.has(name.toLowerCase()))
}

function findUnsupportedPart(message: EmailMessage): string | undefined {
  if ((toAddressList(message.to)?.length ?? 0) !== 1) {
    return "one To recipient"
  }

  if (message.cc !== undefined || message.bcc !== undefined) {
    return "no Cc or Bcc"
  }

  if ((toAddressList(message.replyTo)?.length ?? 0) > 1) {
    return "at most one reply-to"
  }

  if (getCustomHeaderNames(message).length > 0) {
    return "no custom headers"
  }

  if (message.topic === "") {
    return "a topic key, if any"
  }

  if (message.scheduledAt !== undefined && Number.isNaN(message.scheduledAt.getTime())) {
    return "a valid scheduledAt, if any"
  }

  return
}

// Chute rejects unknown fields and accepts only a bare address for `to`. Omit tags and headers.
function toChutePayload(message: EmailMessage, dedupeKey: string): Record<string, unknown> {
  const [to = ""] = toAddressList(message.to) ?? []
  const [replyTo] = toAddressList(message.replyTo) ?? []

  return {
    to: parseAddress(to).email,
    from: message.from,
    ...(replyTo !== undefined && { replyTo }),
    subject: message.subject,
    ...(message.html !== undefined && { html: message.html }),
    ...(message.text !== undefined && { text: message.text }),
    dedupeKey,
    ...(message.topic !== undefined && { topic: message.topic }),
    ...(message.scheduledAt !== undefined && { scheduledAt: message.scheduledAt.toISOString() }),
  }
}

async function readSuccessResponse(response: Response): Promise<EmailSendResult> {
  const body: unknown = await response.json().catch(() => undefined)

  if (!isRecord(body) || typeof body.id !== "string" || !body.id) {
    return {
      status: "ambiguous",
      error: {
        code: "missing-message-id",
        message: "Chute returned a success response without a message ID.",
      },
    }
  }

  if (body.status === FAILED_STATUS) {
    return {
      status: "rejected",
      error: { code: "ses-rejected", message: "Chute marked the email failed." },
    }
  }

  if (body.status === SKIPPED_STATUS) {
    return { status: "accepted", messageId: body.id, skipReason: findSkipReason(body.skipReason) }
  }

  return { status: "accepted", messageId: body.id }
}

// A 422 permanently rejects the address even if Chute omits the reason or message ID.
async function readAddressRejection(response: Response): Promise<EmailSendResult> {
  const body: unknown = await response.json().catch(() => undefined)
  const isRejection = isRecord(body) && body.code === ADDRESS_REJECTED_CODE
  const data = isRejection && isRecord(body.data) ? body.data : {}
  const messageId =
    typeof data.messageId === "string" && data.messageId ? data.messageId : undefined

  return {
    status: "rejected",
    error: {
      code: "address-rejected",
      message: "Chute refused the recipient's address.",
      httpStatusCode: response.status,
      providerCode: ADDRESS_REJECTED_CODE,
      rejectReason: findRejectReason(data.reason),
      ...(messageId !== undefined && { messageId }),
    },
  }
}

// Chute's error messages can include the original request.
function toRefusal(status: number): EmailSendResult {
  if (status === 400) {
    return getInvalidMessageFailure("Chute refused the email as invalid.", status)
  }

  if (status === 413) {
    return getInvalidMessageFailure("The email is over Chute's size limit.", status)
  }

  if (status === 429) {
    return {
      status: "rejected",
      error: { code: "throttled", message: "Chute throttled the send.", httpStatusCode: status },
    }
  }

  if (status === 408 || status >= 500) {
    return getUnconfirmed(status)
  }

  // Configuration errors will persist across retries.
  return {
    status: "rejected",
    error: {
      code: "ses-rejected",
      message:
        "Chute refused the request. Check the API key, its `send` scope, the workspace and the sender's domain.",
      httpStatusCode: status,
      providerCode: `chute-${status}`,
    },
  }
}

function isTransient(result: EmailSendResult) {
  return (
    "error" in result &&
    (result.error.code === "throttled" || result.error.code === "send-unconfirmed")
  )
}

// `accepted` means Chute stored the message under its own ID. SES may never receive it.
// Retries for timeouts, network errors, rate limits and server errors reuse one key per call.
// Pass the same `dedupeKey` across calls to avoid storing a second copy.
export function createChuteTransport({
  delaysMs = DEFAULT_DELAYS_MS,
  sleep = setTimeout,
  ...options
}: ChuteTransportOptions): EmailTransport {
  const request = createChuteRequest(options)

  async function attempt(payload: Record<string, unknown>): Promise<EmailSendResult> {
    const response = await request("POST", "emails/send", payload)

    if (!response) return getUnconfirmed()
    if (response.ok) return await readSuccessResponse(response)

    if (response.status === 422) return await readAddressRejection(response)

    // Cancel the unread body to free the connection.
    await response.body?.cancel()
    return toRefusal(response.status)
  }

  async function send(message: EmailMessage): Promise<EmailSendResult> {
    const unsupported = findUnsupportedPart(message)

    if (unsupported !== undefined) {
      return getInvalidMessageFailure(`Chute sends emails with ${unsupported}.`)
    }

    if (message.html === undefined && message.text === undefined) {
      return getInvalidMessageFailure("Provide an HTML or text body.")
    }

    const payload = toChutePayload(message, message.dedupeKey ?? crypto.randomUUID())
    let result = await attempt(payload)

    for (const delay of delaysMs) {
      if (!isTransient(result)) {
        break
      }

      await sleep(delay)
      result = await attempt(payload)
    }

    return result
  }

  return { send }
}
