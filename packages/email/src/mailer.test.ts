import { describe, expect, it } from "bun:test"
import {
  type EmailErrorDetails,
  EmailSendError,
  type EmailSendResult,
  isAccepted,
  isRetryable,
  isSent,
  type MailerFailedResult,
} from "~/index"

const rejected: EmailSendResult = {
  status: "rejected",
  error: {
    code: "ses-rejected",
    message: "Amazon SES refused the email.",
    httpStatusCode: 400,
    providerCode: "MessageRejected",
  },
}

const ambiguous: EmailSendResult = {
  status: "ambiguous",
  error: { code: "send-unconfirmed", message: "Amazon SES acceptance could not be confirmed." },
}

describe("isSent", () => {
  it.each([
    [{ status: "accepted", messageId: "ses-message-id" }, true],
    [{ status: "skipped" }, true],
    [rejected, false],
    [ambiguous, false],
  ] as const)("treats %j as sent: %p", (sendResult, expected) => {
    expect(isSent(sendResult)).toBe(expected)
  })
})

describe("isAccepted", () => {
  it.each([
    [{ status: "accepted", messageId: "ses-message-id" }, true],
    [{ status: "accepted", messageId: "chute-id", skipReason: "unsubscribed" }, false],
    [{ status: "skipped" }, false],
    [rejected, false],
    [ambiguous, false],
  ] as const)("treats %j as accepted: %p", (sendResult, expected) => {
    expect(isAccepted(sendResult)).toBe(expected)
  })
})

describe("isRetryable", () => {
  function failure(
    status: "rejected" | "ambiguous",
    code: EmailErrorDetails["code"],
  ): EmailSendResult {
    return { status, error: { code, message: "Failed." } }
  }

  it.each([
    [failure("rejected", "throttled"), true],
    [failure("ambiguous", "send-unconfirmed"), true],
    [failure("ambiguous", "missing-message-id"), true],
    [rejected, false],
    [failure("rejected", "invalid-message"), false],
    [failure("rejected", "credentials-unavailable"), true],
    [failure("rejected", "region-unavailable"), true],
    [{ ...rejected, error: { ...rejected.error, providerCode: "SendingPausedException" } }, true],
    [
      { ...rejected, error: { ...rejected.error, providerCode: "AccountSuspendedException" } },
      true,
    ],
    [{ ...rejected, error: { ...rejected.error, providerCode: "AccessDeniedException" } }, false],
    [{ status: "accepted", messageId: "ses-message-id" }, false],
    [{ status: "skipped" }, false],
  ] as const)("treats %j as retryable: %p", (sendResult, expected) => {
    expect(isRetryable(sendResult)).toBe(expected)
  })

  it("reads the result from a thrown EmailSendError", () => {
    expect(isRetryable(new EmailSendError(ambiguous as MailerFailedResult))).toBe(true)
    expect(isRetryable(new EmailSendError(rejected as MailerFailedResult))).toBe(false)
  })
})
