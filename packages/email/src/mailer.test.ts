import { beforeEach, describe, expect, it } from "bun:test"
import {
  createMailer,
  type EmailErrorDetails,
  type EmailMessage,
  EmailSendError,
  type EmailSendResult,
  type EmailTransport,
  isRetryable,
  isSent,
  type MailerFailedResult,
  type MailerLogger,
  type MailerOptions,
} from "~/index"

interface LogEntry {
  level: "info" | "warn"
  message: string
  details: object
}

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

const message = {
  to: "reader@example.net",
  subject: "Your sign-in link",
  html: "<p>Sign in to Reports.</p>",
  text: "Sign in to Reports.",
}

describe("createMailer", () => {
  let sent: EmailMessage[]
  let logs: LogEntry[]
  let result: EmailSendResult

  const transport: EmailTransport = {
    async send(email) {
      sent.push(email)
      return result
    },
  }

  const logger: MailerLogger = {
    info: (message, details) => logs.push({ level: "info", message, details }),
    warn: (message, details) => logs.push({ level: "warn", message, details }),
  }

  function createTestMailer(options: Partial<MailerOptions> = {}) {
    return createMailer({
      transport,
      from: "Reports <reports@example.com>",
      replyTo: "support@example.com",
      logger,
      ...options,
    })
  }

  beforeEach(() => {
    sent = []
    logs = []
    result = { status: "accepted", messageId: "ses-message-id" }
  })

  describe("sends", () => {
    it("resolves the accepted result from trySend", async () => {
      expect(await createTestMailer().trySend(message)).toEqual({
        status: "accepted",
        messageId: "ses-message-id",
      })
    })

    it("applies the default sender and reply-to address", async () => {
      expect(await createTestMailer().send(message)).toEqual({
        status: "accepted",
        messageId: "ses-message-id",
      })
      expect(sent).toEqual([
        { ...message, from: "Reports <reports@example.com>", replyTo: "support@example.com" },
      ])
      expect(logs).toEqual([])
    })

    it("formats named addresses before they reach the transport", async () => {
      await createTestMailer({
        from: { email: "reports@example.com", name: "Reports" },
        replyTo: { email: "support@example.com", name: "Support" },
      }).send({
        ...message,
        to: { email: "lukasz@example.net", name: "Łukasz" },
        cc: ["owner@example.net", { email: "team@example.net", name: "Team, Reports" }],
      })

      expect(sent).toEqual([
        {
          ...message,
          from: "Reports <reports@example.com>",
          to: "=?UTF-8?B?xYF1a2Fzeg==?= <lukasz@example.net>",
          cc: ["owner@example.net", '"Team, Reports" <team@example.net>'],
          replyTo: "Support <support@example.com>",
        },
      ])
    })

    it("passes string addresses to the transport unchanged", async () => {
      await createTestMailer().send({ ...message, bcc: ["archive@example.com"] })

      expect(sent).toEqual([
        {
          ...message,
          from: "Reports <reports@example.com>",
          replyTo: "support@example.com",
          bcc: ["archive@example.com"],
        },
      ])
    })

    it("lets a message override the reply-to address", async () => {
      await createTestMailer().send({ ...message, replyTo: ["owner@example.net"] })

      expect(sent[0]?.replyTo).toEqual(["owner@example.net"])
    })

    it("sends without a reply-to address when neither sets one", async () => {
      await createTestMailer({ replyTo: undefined }).send(message)

      expect(sent[0]?.replyTo).toBeUndefined()
    })
  })

  describe("failed sends", () => {
    // A sender built from a missing environment variable, which the types cannot catch.
    const missingSender = { email: undefined as unknown as string, name: "Reports" }

    it("resolves an invalid-message result when an address has no email", async () => {
      expect(await createTestMailer({ from: missingSender }).trySend(message)).toEqual({
        status: "rejected",
        error: { code: "invalid-message", message: "An address in the email has no valid email." },
      })
      expect(sent).toHaveLength(0)
      expect(logs).toEqual([
        {
          level: "warn",
          message: "Email send failed",
          details: { status: "rejected", code: "invalid-message" },
        },
      ])
    })

    it("throws an EmailSendError from send when an address has no email", async () => {
      const error = await createTestMailer({ from: missingSender })
        .send(message)
        .catch((caught: unknown) => caught)

      expect(error).toBeInstanceOf(EmailSendError)
      expect(error).toMatchObject({ code: "invalid-message" })
    })

    it.each([rejected, ambiguous])(
      "throws an EmailSendError for a $status result",
      async failure => {
        result = failure

        const error = await createTestMailer()
          .send(message)
          .catch((caught: unknown) => caught)

        expect(error).toBeInstanceOf(EmailSendError)
        expect(error).toMatchObject({
          name: "EmailSendError",
          status: failure.status,
          result: failure,
        })
        expect(sent).toHaveLength(1)
      },
    )

    it("exposes the safe error fields on the thrown error", async () => {
      result = rejected

      await expect(createTestMailer().send(message)).rejects.toMatchObject({
        message: "Amazon SES refused the email.",
        status: "rejected",
        code: "ses-rejected",
        httpStatusCode: 400,
        providerCode: "MessageRejected",
      })
    })

    it("keeps recipients and bodies out of the thrown error", async () => {
      result = rejected

      const error = await createTestMailer()
        .send(message)
        .catch((caught: unknown) => caught)

      expect(JSON.stringify(error)).not.toContain("reader@example.net")
      expect(JSON.stringify(error)).not.toContain("Sign in to Reports.")
    })

    it.each([rejected, ambiguous])("returns a $status result from trySend", async failure => {
      result = failure

      expect(await createTestMailer().trySend(message)).toBe(failure)
      expect(sent).toHaveLength(1)
    })

    it.each(["send", "trySend"] as const)(
      "logs only the safe error fields from %s",
      async method => {
        result = rejected
        await createTestMailer()
          [method](message)
          .catch(() => {})

        expect(logs).toEqual([
          {
            level: "warn",
            message: "Email send failed",
            details: {
              status: "rejected",
              code: "ses-rejected",
              httpStatusCode: 400,
              providerCode: "MessageRejected",
            },
          },
        ])
      },
    )
  })

  describe("loggers", () => {
    it("takes a logger whose details are a record, such as one that serializes err", () => {
      type LogContext = Record<string, unknown> & { err?: unknown }
      const recordLogger = {
        info: (_message: string, _context?: LogContext) => {},
        warn: (_message: string, _context?: LogContext) => {},
      }

      expect(createTestMailer({ logger: recordLogger }).trySend).toBeFunction()
    })

    it("still takes a logger whose details are any object", () => {
      const objectLogger = {
        info: (_message: string, _details: object) => {},
        warn: (_message: string, _details: object) => {},
      }

      expect(createTestMailer({ logger: objectLogger }).trySend).toBeFunction()
    })
  })

  describe("dry runs", () => {
    it("resolves from trySend without calling the transport", async () => {
      expect(await createTestMailer({ dryRun: true }).trySend(message)).toEqual({
        status: "skipped",
      })
      expect(sent).toEqual([])
    })

    it("logs the payload and skips the transport", async () => {
      expect(await createTestMailer({ dryRun: true }).send(message)).toEqual({ status: "skipped" })
      expect(sent).toEqual([])
      expect(logs).toEqual([
        {
          level: "info",
          message: "Email not sent (dry run)",
          details: {
            ...message,
            from: "Reports <reports@example.com>",
            replyTo: "support@example.com",
          },
        },
      ])
    })
  })
})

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
