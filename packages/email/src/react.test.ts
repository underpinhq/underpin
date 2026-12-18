import { beforeEach, describe, expect, it } from "bun:test"
import { createElement } from "react"
import {
  type EmailMessage,
  EmailSendError,
  type EmailSendResult,
  type EmailTransport,
  type MailerLogger,
} from "~/index"
import { createReactMailer, type ReactMailerOptions, renderEmail } from "~/react"

interface LogEntry {
  level: "info" | "warn"
  message: string
  details: object
}

interface GreetingProps {
  name: string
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

function Greeting({ name }: GreetingProps) {
  return createElement("p", null, `Hello, ${name}.`)
}

function Broken(): never {
  throw new TypeError("Cannot read properties of undefined (reading 'secret@example.net')")
}

describe("renderEmail", () => {
  it("renders the HTML and plain-text parts", async () => {
    const { html, text } = await renderEmail(createElement(Greeting, { name: "Łukasz" }))

    expect(html).toContain("<p>Hello, Łukasz.</p>")
    expect(text).toBe("Hello, Łukasz.")
  })

  it("passes plain-text options to the converter", async () => {
    const element = createElement(
      "div",
      null,
      createElement("span", { className: "step" }, "1"),
      createElement("span", null, "Add your site"),
    )

    const { text } = await renderEmail(element, {
      plainText: {
        selectors: [{ selector: ".step", format: "inlineSurround", options: { suffix: ". " } }],
      },
    })

    expect(text).toBe("1. Add your site")
  })
})

describe("createReactMailer", () => {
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

  function createTestMailer(options: Partial<ReactMailerOptions> = {}) {
    return createReactMailer({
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

  describe("happy paths", () => {
    it("passes an html and text message through with the default sender and reply-to", async () => {
      expect(await createTestMailer().send(message)).toEqual({
        status: "accepted",
        messageId: "ses-message-id",
      })
      expect(sent).toEqual([
        { ...message, from: "Reports <reports@example.com>", replyTo: "support@example.com" },
      ])
      expect(logs).toEqual([])
    })

    it("renders the element into both body parts and formats named addresses", async () => {
      await createTestMailer({
        from: { email: "reports@example.com", name: "Reports" },
        replyTo: undefined,
      }).send({
        to: { email: "lukasz@example.net", name: "Łukasz" },
        cc: ["owner@example.net", { email: "team@example.net", name: "Team, Reports" }],
        subject: "Welcome",
        react: createElement(Greeting, { name: "Łukasz" }),
      })

      expect(sent).toEqual([
        {
          from: "Reports <reports@example.com>",
          to: "=?UTF-8?B?xYF1a2Fzeg==?= <lukasz@example.net>",
          cc: ["owner@example.net", '"Team, Reports" <team@example.net>'],
          subject: "Welcome",
          html: expect.stringContaining("<p>Hello, Łukasz.</p>"),
          text: "Hello, Łukasz.",
        },
      ])
    })

    it("wraps every template with the mailer's render options", async () => {
      await createTestMailer({
        render: {
          wrap: element =>
            createElement("main", null, createElement("h1", null, "Reports"), element),
        },
      }).send({
        to: "reader@example.net",
        subject: "Welcome",
        react: createElement(Greeting, { name: "Reader" }),
      })

      expect(sent[0]?.html).toContain("<main><h1>Reports</h1><p>Hello, Reader.</p></main>")
      expect(sent[0]?.text).toBe("REPORTS\n\nHello, Reader.")
    })

    it("lets a message override the reply-to address", async () => {
      await createTestMailer().send({ ...message, replyTo: ["owner@example.net"] })

      expect(sent[0]?.replyTo).toEqual(["owner@example.net"])
    })

    it("renders and logs a dry run without calling the transport", async () => {
      expect(
        await createTestMailer({ dryRun: true }).send({
          to: "reader@example.net",
          subject: "Welcome",
          react: createElement(Greeting, { name: "Reader" }),
        }),
      ).toEqual({ status: "skipped" })

      expect(sent).toEqual([])
      expect(logs).toEqual([
        {
          level: "info",
          message: "Email not sent (dry run)",
          details: {
            from: "Reports <reports@example.com>",
            to: "reader@example.net",
            replyTo: "support@example.com",
            subject: "Welcome",
            html: expect.stringContaining("<p>Hello, Reader.</p>"),
            text: "Hello, Reader.",
          },
        },
      ])
    })

    it("logs the scheduled time of a dry run", async () => {
      const scheduledAt = new Date("2026-12-25T09:00:00.000Z")
      await createTestMailer({ dryRun: true }).send({
        to: "reader@example.net",
        subject: "Welcome",
        react: createElement(Greeting, { name: "Reader" }),
        scheduledAt,
      })

      expect(logs[0]?.details).toMatchObject({ scheduledAt })
    })
  })

  describe("sad paths", () => {
    it.each([rejected, ambiguous])(
      "resolves a $status result from trySend and throws it from send",
      async failure => {
        result = failure
        const mailer = createTestMailer()

        expect(await mailer.trySend(message)).toBe(failure)
        await expect(mailer.send(message)).rejects.toMatchObject({
          name: "EmailSendError",
          status: failure.status,
          result: failure,
        })
      },
    )

    it("puts only the safe error fields on the thrown error and the log", async () => {
      result = rejected

      const error = await createTestMailer()
        .send(message)
        .catch((caught: unknown) => caught)

      expect(error).toBeInstanceOf(EmailSendError)
      expect(error).toMatchObject({
        message: "Amazon SES refused the email.",
        code: "ses-rejected",
        httpStatusCode: 400,
        providerCode: "MessageRejected",
      })
      expect(JSON.stringify(error)).not.toContain("reader@example.net")
      expect(JSON.stringify(error)).not.toContain("Sign in to Reports.")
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
    })

    it("logs the reason and message id of an address the transport refused", async () => {
      result = {
        status: "rejected",
        error: {
          code: "address-rejected",
          message: "Chute refused the recipient's address.",
          httpStatusCode: 422,
          providerCode: "ADDRESS_REJECTED",
          rejectReason: "disposable",
          messageId: "msg_rejected",
        },
      }

      await createTestMailer().trySend(message)

      expect(logs).toEqual([
        {
          level: "warn",
          message: "Email send failed",
          details: {
            status: "rejected",
            code: "address-rejected",
            httpStatusCode: 422,
            providerCode: "ADDRESS_REJECTED",
            rejectReason: "disposable",
            messageId: "msg_rejected",
          },
        },
      ])
    })

    it("rejects an address without an email before calling the transport", async () => {
      // Simulate a missing environment variable.
      const mailer = createTestMailer({
        from: { email: undefined as unknown as string, name: "Reports" },
      })

      expect(await mailer.trySend(message)).toEqual({
        status: "rejected",
        error: { code: "invalid-message", message: "An address in the email has no valid email." },
      })
      await expect(mailer.send(message)).rejects.toMatchObject({ code: "invalid-message" })
      expect(sent).toEqual([])
      expect(logs[0]).toEqual({
        level: "warn",
        message: "Email send failed",
        details: { status: "rejected", code: "invalid-message" },
      })
    })
  })

  describe("render failures", () => {
    const broken = { to: "reader@example.net", subject: "Broken", react: createElement(Broken) }

    it("resolves a rejected result from trySend and throws from send", async () => {
      const mailer = createTestMailer()

      expect(await mailer.trySend(broken)).toEqual({
        status: "rejected",
        error: { code: "invalid-message", message: "The email could not be rendered." },
      })
      await expect(mailer.send(broken)).rejects.toMatchObject({ code: "invalid-message" })
      expect(sent).toEqual([])
    })

    it("rejects in a dry run too, so template bugs surface locally", async () => {
      expect(await createTestMailer({ dryRun: true }).trySend(broken)).toMatchObject({
        status: "rejected",
      })
    })

    it("logs only the error name, never its message", async () => {
      await createTestMailer().trySend(broken)

      expect(logs).toEqual([
        {
          level: "warn",
          message: "Email send failed",
          details: { status: "rejected", code: "invalid-message", renderError: "TypeError" },
        },
      ])
    })
  })
})
