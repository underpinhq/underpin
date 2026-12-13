import { formatMessage } from "./address.js"
import type {
  EmailErrorDetails,
  EmailMessage,
  EmailMessageInput,
  EmailSendResult,
  EmailTransport,
} from "./index.js"

// `Omit` does not distribute over a union, so each message shape drops `from` on its own.
type WithoutSender<Message> = Message extends unknown ? Omit<Message, "from"> : never

export type MailerMessage = WithoutSender<EmailMessageInput>

export type MailerSendResult = EmailSendResult | { status: "skipped" }

export type MailerSentResult = Extract<MailerSendResult, { status: "accepted" | "skipped" }>

export type MailerFailedResult = Exclude<EmailSendResult, { status: "accepted" }>

export type MailerAcceptedResult = Extract<MailerSendResult, { status: "accepted" }>

export interface MailerLogger {
  info(message: string, details: Record<string, unknown>): void
  warn(message: string, details: Record<string, unknown>): void
}

export interface MailerOptions {
  transport: EmailTransport
  from: EmailMessageInput["from"]
  replyTo?: EmailMessageInput["replyTo"]
  dryRun?: boolean
  logger?: MailerLogger
}

interface Mailer {
  send(message: MailerMessage): Promise<MailerSentResult>
  trySend(message: MailerMessage): Promise<MailerSendResult>
}

// Built-in transports omit recipients and bodies from errors.
export class EmailSendError extends Error {
  override readonly name = "EmailSendError"
  readonly status: MailerFailedResult["status"]
  readonly code: EmailErrorDetails["code"]
  readonly httpStatusCode?: number
  readonly providerCode?: string
  readonly result: MailerFailedResult

  constructor(result: MailerFailedResult) {
    super(result.error.message)
    this.status = result.status
    this.code = result.error.code
    this.httpStatusCode = result.error.httpStatusCode
    this.providerCode = result.error.providerCode
    this.result = result
  }
}

export function getInvalidAddressFailure(): MailerFailedResult {
  return {
    status: "rejected",
    error: { code: "invalid-message", message: "An address in the email has no valid email." },
  }
}

export function createMailer({
  transport,
  from,
  replyTo,
  dryRun = false,
  logger = console,
}: MailerOptions): Mailer {
  async function trySend(message: MailerMessage): Promise<MailerSendResult> {
    let email: EmailMessage

    try {
      email = formatMessage({ ...message, from, replyTo: message.replyTo ?? replyTo })
    } catch {
      const failure = getInvalidAddressFailure()
      logger.warn("Email send failed", { status: failure.status, code: failure.error.code })
      return failure
    }

    if (dryRun) {
      logger.info("Email not sent (dry run)", { ...email })
      return { status: "skipped" }
    }

    const result = await transport.send(email)

    if (result.status !== "accepted") {
      // Keep recipient and body data out of failure logs.
      const { code, httpStatusCode, providerCode, rejectReason, messageId } = result.error
      logger.warn("Email send failed", {
        status: result.status,
        code,
        httpStatusCode,
        providerCode,
        ...(rejectReason !== undefined && { rejectReason }),
        ...(messageId !== undefined && { messageId }),
      })
    }

    return result
  }

  async function send(message: MailerMessage): Promise<MailerSentResult> {
    return getSentResult(await trySend(message))
  }

  return { send, trySend }
}

// Retry configuration failures so a fix can unblock queued mail.
const RETRYABLE_CODES = new Set<EmailErrorDetails["code"]>([
  "throttled",
  "send-unconfirmed",
  "missing-message-id",
  "credentials-unavailable",
  "region-unavailable",
])

// Keep queued mail until the AWS account can send again.
const RETRYABLE_PROVIDER_CODES = new Set(["SendingPausedException", "AccountSuspendedException"])

// Retrying an ambiguous send can deliver a duplicate.
export function isRetryable(resultOrError: MailerSendResult | EmailSendError): boolean {
  const result = resultOrError instanceof EmailSendError ? resultOrError.result : resultOrError

  if (!("error" in result)) {
    return false
  }

  const { code, providerCode } = result.error

  return RETRYABLE_CODES.has(code) || RETRYABLE_PROVIDER_CODES.has(providerCode ?? "")
}

// Dry runs count as sent so sign-in flows work locally.
export function isSent(result: MailerSendResult): result is MailerSentResult {
  return result.status === "accepted" || result.status === "skipped"
}

// Use for send counts. Excludes dry runs and messages the transport accepted but skipped.
export function isAccepted(result: MailerSendResult): result is MailerAcceptedResult {
  return result.status === "accepted" && !result.skipReason
}

export function getSentResult(result: MailerSendResult): MailerSentResult {
  if (!isSent(result)) {
    throw new EmailSendError(result)
  }

  return result
}
