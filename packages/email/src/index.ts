import {
  SESv2Client,
  SESv2ServiceException,
  SendEmailCommand,
  type SendEmailCommandInput,
  type SESv2ClientConfig,
} from "@aws-sdk/client-sesv2"
import { type Address, formatMessage, toAddressList } from "./address.js"
import { getInvalidAddressFailure } from "./mailer.js"

export type { Address, Addresses, NamedAddress } from "./address.js"

export { createEmailDelivery, isDelivered } from "./delivery.js"
export type {
  EmailDelivery,
  EmailDeliveryCreate,
  EmailDeliveryKey,
  EmailDeliveryMailer,
  EmailDeliveryOptions,
  EmailDeliveryPruneFilter,
  EmailDeliveryRecord,
  EmailDeliveryResult,
  EmailDeliverySkip,
  EmailDeliveryStatus,
  EmailDeliveryStore,
  EmailDeliveryUpdate,
  EmailDeliveryVersion,
  EmailPruneOptions,
  EmailSendOutcome,
} from "./delivery.js"

export { sendWithRetry } from "./retry.js"
export type { RetryMailer, SendWithRetryOptions } from "./retry.js"

export { createChuteTransport } from "./chute-transport.js"
export type { ChuteTransportOptions } from "./chute-transport.js"

export { createMailpitTransport } from "./mailpit.js"
export type { MailpitTransportOptions } from "./mailpit.js"

export { EmailSendError, isAccepted, isRetryable, isSent } from "./mailer.js"
export type {
  MailerAcceptedResult,
  MailerFailedResult,
  MailerLogger,
  MailerMessage,
  MailerOptions,
  MailerSendResult,
  MailerSentResult,
} from "./mailer.js"

export interface SesTransportOptions {
  // Defaults to `AWS_REGION` or the shared AWS config.
  region?: string
  // SES falls back to the sending identity's default configuration set, if any.
  configurationSet?: string
  credentials?: SESv2ClientConfig["credentials"]
}

export interface EmailEnvelope<Recipient> {
  from: Recipient
  to: Recipient | readonly Recipient[]
  subject: string
  replyTo?: Recipient | readonly Recipient[]
  cc?: Recipient | readonly Recipient[]
  bcc?: Recipient | readonly Recipient[]
  tags?: Readonly<Record<string, string>>
  headers?: Readonly<Record<string, string>>
  // Chute returns the first send for a repeated key. SES and Mailpit ignore it.
  dedupeKey?: string
  // Chute checks subscriptions and adds one-click unsubscribe headers. SES and Mailpit ignore it.
  topic?: string
  // Chute holds the email until this time. SES and Mailpit cannot hold one and refuse it.
  scheduledAt?: Date
}

export interface HtmlEmail<Recipient> extends EmailEnvelope<Recipient> {
  html: string
  text?: string
}

export interface TextEmail<Recipient> extends EmailEnvelope<Recipient> {
  html?: string
  text: string
}

// Transports receive formatted address strings.
export type EmailMessage = HtmlEmail<string> | TextEmail<string>

// Callers can also pass `{ email, name }`.
export type EmailMessageInput = HtmlEmail<Address> | TextEmail<Address>

export interface EmailErrorDetails {
  code:
    | "invalid-message"
    | "region-unavailable"
    | "credentials-unavailable"
    | "throttled"
    | "ses-rejected"
    | "send-unconfirmed"
    | "missing-message-id"
    | "address-rejected"
  message: string
  httpStatusCode?: number
  providerCode?: string
  // Set for `address-rejected`.
  rejectReason?: EmailRejectReason
  // Some transports store a failed message for a rejected address.
  messageId?: string
}

// `blocked` can apply to an address or domain. Missing or unfamiliar reasons map to `unknown`.
export type EmailRejectReason =
  | "invalid_format"
  | "no_mail_host"
  | "disposable"
  | "blocked"
  | "unknown"

export type EmailSkipReason = "suppressed" | "unsubscribed" | "unknown"

export type EmailSendResult =
  // With `skipReason`, the transport accepted the email but will never send it.
  | { status: "accepted"; messageId: string; skipReason?: EmailSkipReason }
  | { status: "rejected" | "ambiguous"; error: EmailErrorDetails }

// A transport that cannot hold an email must refuse a message with `scheduledAt`, never send it early.
export interface EmailTransport {
  send(message: EmailMessage): Promise<EmailSendResult>
}

// SES can format named addresses even when called directly.
export interface SesTransport extends EmailTransport {
  send(message: EmailMessageInput): Promise<EmailSendResult>
}

// Only known SES error codes are safe to expose in the result.
const SAFE_SES_ERROR_CODES = new Set([
  "AccessDenied",
  "AccessDeniedException",
  "AccountSuspendedException",
  "BadRequestException",
  "InvalidClientTokenId",
  "LimitExceededException",
  "MailFromDomainNotVerifiedException",
  "MessageRejected",
  "NotFoundException",
  "SendingPausedException",
  "ThrottlingException",
  "TooManyRequestsException",
])

function toNameValueList(
  entries: Readonly<Record<string, string>> | undefined,
): { Name: string; Value: string }[] | undefined {
  return entries && Object.entries(entries).map(([Name, Value]) => ({ Name, Value }))
}

function toContent(data: string | undefined): { Charset: string; Data: string } | undefined {
  return data === undefined ? undefined : { Charset: "UTF-8", Data: data }
}

function classifySendFailure(error: unknown): EmailSendResult {
  if (error instanceof Error && error.name === "CredentialsProviderError") {
    return {
      status: "rejected",
      error: { code: "credentials-unavailable", message: "AWS credentials could not be resolved." },
    }
  }

  const { name, $metadata } = error instanceof SESv2ServiceException ? error : {}
  const httpStatusCode = $metadata?.httpStatusCode

  if (
    name !== undefined &&
    httpStatusCode !== undefined &&
    httpStatusCode >= 400 &&
    httpStatusCode < 500 &&
    httpStatusCode !== 408 &&
    name !== "RequestTimeout" &&
    name !== "RequestTimeoutException"
  ) {
    const throttled = httpStatusCode === 429 || name === "ThrottlingException"

    return {
      status: "rejected",
      error: {
        code: throttled ? "throttled" : "ses-rejected",
        message: throttled ? "Amazon SES throttled the send." : "Amazon SES refused the email.",
        httpStatusCode,
        ...(SAFE_SES_ERROR_CODES.has(name) && { providerCode: name }),
      },
    }
  }

  return {
    status: "ambiguous",
    error: {
      code: "send-unconfirmed",
      message: "Amazon SES acceptance could not be confirmed.",
      ...(httpStatusCode !== undefined && { httpStatusCode }),
    },
  }
}

export function createSesTransport({
  region,
  configurationSet,
  credentials,
}: SesTransportOptions = {}): SesTransport {
  const client = new SESv2Client({ region, credentials, maxAttempts: 1 })

  async function send(input: EmailMessageInput): Promise<EmailSendResult> {
    let message: EmailMessage

    try {
      message = formatMessage(input)
    } catch {
      return getInvalidAddressFailure()
    }

    if (message.scheduledAt !== undefined) {
      return {
        status: "rejected",
        error: { code: "invalid-message", message: "Amazon SES cannot schedule an email." },
      }
    }

    const { from } = message
    const recipients = toAddressList(message.to)

    if (
      !from?.trim() ||
      !recipients?.length ||
      (message.html === undefined && message.text === undefined)
    ) {
      return {
        status: "rejected",
        error: {
          code: "invalid-message",
          message: "Provide a sender, a To recipient, and an HTML or text body.",
        },
      }
    }

    const command: SendEmailCommandInput = {
      ConfigurationSetName: configurationSet,
      FromEmailAddress: from,
      Destination: {
        ToAddresses: recipients,
        CcAddresses: toAddressList(message.cc),
        BccAddresses: toAddressList(message.bcc),
      },
      ReplyToAddresses: toAddressList(message.replyTo),
      EmailTags: toNameValueList(message.tags),
      Content: {
        Simple: {
          Subject: { Charset: "UTF-8", Data: message.subject },
          Body: {
            Html: toContent(message.html),
            Text: toContent(message.text),
          },
          Headers: toNameValueList(message.headers),
        },
      },
    }

    try {
      await client.config.region()
    } catch {
      return {
        status: "rejected",
        error: {
          code: "region-unavailable",
          message: "AWS region could not be resolved. Set AWS_REGION or pass a region.",
        },
      }
    }

    try {
      const { MessageId } = await client.send(new SendEmailCommand(command))

      if (typeof MessageId === "string" && MessageId.trim()) {
        return { status: "accepted", messageId: MessageId }
      }

      return {
        status: "ambiguous",
        error: {
          code: "missing-message-id",
          message: "Amazon SES returned a success response without a message ID.",
        },
      }
    } catch (error) {
      return classifySendFailure(error)
    }
  }

  return { send }
}
