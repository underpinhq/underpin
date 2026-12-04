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
  EmailDeliveryFeedbackStore,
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

export { createSesFeedbackConsumer } from "./feedback.js"
export type {
  SesBounceEvent,
  SesBounceType,
  SesComplaintEvent,
  SesFeedbackConsumer,
  SesFeedbackConsumerOptions,
  SesFeedbackEvent,
  SesFeedbackLogger,
  SesFeedbackPollResult,
  UndeliverableEmail,
  UndeliverableKind,
} from "./feedback.js"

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
  // When omitted, the AWS SDK resolves the region from `AWS_REGION` or the shared AWS config.
  region?: string
  // When omitted, SES applies the sending identity's default configuration set, if it has one.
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
  // Names one email for a transport that stores it, such as Chute: a repeated key returns the
  // first send instead of storing a second copy. SES and Mailpit ignore it.
  dedupeKey?: string
  // The subscription topic of an email a reader can turn off, for a transport that checks it,
  // such as Chute: it skips the email for a reader who left the topic and adds its own one-click
  // unsubscribe headers. SES and Mailpit ignore it.
  topic?: string
}

export interface HtmlEmail<Recipient> extends EmailEnvelope<Recipient> {
  html: string
  text?: string
}

export interface TextEmail<Recipient> extends EmailEnvelope<Recipient> {
  html?: string
  text: string
}

// What a transport receives: every address is already a formatted string.
export type EmailMessage = HtmlEmail<string> | TextEmail<string>

// What callers pass: an address may also be a `{ email, name }` object.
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
  // Why the transport refused the recipient's address, set with the code `address-rejected`.
  rejectReason?: EmailRejectReason
  // The id of the failed message the transport stored for a refused address, when it named one.
  messageId?: string
}

// Why a transport that checks addresses, such as Chute, refused the recipient: an address no mail
// server accepts, a domain without a mail server, a disposable email domain, or an address or
// domain blocked by the transport. `unknown` stands for a reason the transport did not name or
// this package does not know.
export type EmailRejectReason =
  | "invalid_format"
  | "no_mail_host"
  | "disposable"
  | "blocked"
  | "unknown"

// Why a transport that checks subscriptions, such as Chute, took an email and will never send it.
// `unknown` stands for a reason the transport did not name or this package does not know.
export type EmailSkipReason = "suppressed" | "unsubscribed" | "unknown"

export type EmailSendResult =
  // `skipReason` is set when the transport took the email and will never send it.
  | { status: "accepted"; messageId: string; skipReason?: EmailSkipReason }
  | { status: "rejected" | "ambiguous"; error: EmailErrorDetails }

export interface EmailTransport {
  send(message: EmailMessage): Promise<EmailSendResult>
}

// Unlike a plain `EmailTransport`, the SES transport also formats named addresses itself.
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
