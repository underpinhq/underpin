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

// Where Chute runs and which workspace the key opens. The transport and the client share it.
export interface ChuteOptions {
  // The Chute API's base address, such as `http://chute:3000`.
  url: string
  // A Chute API key. The transport needs the `send` scope, the client the `contacts` scope.
  apiKey: string
  // The id or slug of the workspace the key belongs to.
  workspace: string
  // Milliseconds to wait for one request before it counts as unanswered. Defaults to 5 seconds.
  timeoutMs?: number
}

export interface ChuteTransportOptions extends ChuteOptions {
  // The waits before each further attempt. Defaults to 1, 3 and 6 seconds: three retries over
  // about 10 seconds.
  delaysMs?: readonly number[]
  // Waits the given milliseconds. Tests pass a stub.
  sleep?: (ms: number) => Promise<unknown>
}

const DEFAULT_TIMEOUT_MS = 5000

const DEFAULT_DELAYS_MS = [1000, 3000, 6000]

// Sends one request to a route under the workspace, such as `emails`. Resolves `undefined` when
// Chute did not answer in time or could not be reached.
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

// Every message status but this one means Chute took the email.
const FAILED_STATUS = "failed"

// A suppressed or unsubscribed recipient. It counts as accepted, as a send to an address on SES's
// own suppression list does, and carries Chute's reason, which ends a delivery row as skipped.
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

// Chute's reason for a skip, or `unknown` for one it did not name or a newer Chute added.
function findSkipReason(value: unknown): EmailSkipReason {
  return SKIP_REASONS.find(reason => reason === value) ?? "unknown"
}

const REJECT_REASONS: readonly EmailRejectReason[] = [
  "invalid_format",
  "no_mail_host",
  "disposable",
  "blocked",
]

// Chute's reason for refusing an address, or `unknown` for one it did not name or a newer Chute
// added.
export function findRejectReason(value: unknown): EmailRejectReason {
  return REJECT_REASONS.find(reason => reason === value) ?? "unknown"
}

// The code of Chute's 422 for an address that failed its checks.
export const ADDRESS_REJECTED_CODE = "ADDRESS_REJECTED"

// The RFC 8058 headers a notification library adds to an email a reader can turn off. Chute
// writes its own for a topic send, pointing at its own unsubscribe page, so a topic email's copies
// are left out rather than refused.
const ONE_CLICK_HEADERS = new Set(["list-unsubscribe", "list-unsubscribe-post"])

// The headers Chute would have to carry: every header but a topic email's one-click pair.
function getCustomHeaderNames(message: EmailMessage) {
  const names = Object.keys(message.headers ?? {})
  if (message.topic === undefined) return names

  return names.filter(name => !ONE_CLICK_HEADERS.has(name.toLowerCase()))
}

// Chute's send takes one recipient, one reply-to and no extra headers. An email it cannot carry
// is refused here, before any request, rather than sent without a part the caller set.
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

  return
}

// The body `POST /v1/workspaces/{workspace}/emails` takes. Chute refuses a field it does not
// read, so only these are sent. `to` is the bare address, and tags and headers have no field.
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

// Reads Chute's 422, which answers a send to an address that failed Chute's checks: the reason
// and the id of the `failed` message Chute stored. A body without them still counts as a refused
// address, with the reason `unknown`. Chute refuses the address again on every send, so the
// result takes a code `isRetryable` never retries.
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

// Maps a refusal to a result. Chute's error message is left out: it may quote the request.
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

  // A missing or revoked key, a key without the `send` scope, another workspace, or a sender
  // outside the workspace's domains. Each fails again until someone changes the configuration,
  // so the result takes a code `isRetryable` never retries.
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

// Whether the next attempt may get another answer: a rate limit, a timeout or a server error.
function isTransient(result: EmailSendResult) {
  return (
    "error" in result &&
    (result.error.code === "throttled" || result.error.code === "send-unconfirmed")
  )
}

// A transport that hands each email to Chute's transactional send, which stores it and sends it
// through SES. Chute answers before SES sees the email, so `accepted` means Chute stored it, and
// `messageId` is Chute's message id. A timeout, a network error, a rate limit or a server error
// is tried again after each delay. Every attempt carries the message's `dedupeKey`, or one key
// made for this `send`, so the retries here never store a second copy. A later `send` of the
// same email stores it once only when the caller passes the same `dedupeKey`.
export function createChuteTransport({
  delaysMs = DEFAULT_DELAYS_MS,
  sleep = setTimeout,
  ...options
}: ChuteTransportOptions): EmailTransport {
  const request = createChuteRequest(options)

  async function attempt(payload: Record<string, unknown>): Promise<EmailSendResult> {
    const response = await request("POST", "emails", payload)

    if (!response) return getUnconfirmed()
    if (response.ok) return await readSuccessResponse(response)

    if (response.status === 422) return await readAddressRejection(response)

    // Any other refusal's body is never read, and cancelling it frees the connection.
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
