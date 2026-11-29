import { beforeEach, describe, expect, it } from "bun:test"
import { createElement } from "react"
import type { EmailMessage, EmailSendResult, EmailTransport, MailerLogger } from "~/index"
import { EmailSendError } from "~/index"
import { createReactMailer, type RenderOptions, renderEmail } from "~/react"

interface LogEntry {
  level: "info" | "warn"
  message: string
  details: object
}

interface GreetingProps {
  name: string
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

  it("wraps the element before rendering both parts", async () => {
    const { html, text } = await renderEmail(createElement(Greeting, { name: "Łukasz" }), {
      wrap: element => createElement("main", { className: "origin" }, element),
    })

    expect(html).toContain('<main class="origin"><p>Hello, Łukasz.</p></main>')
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

  function createTestMailer(dryRun = false, render?: RenderOptions) {
    return createReactMailer({
      transport,
      from: { email: "reports@example.com", name: "Reports" },
      logger,
      dryRun,
      render,
    })
  }

  beforeEach(() => {
    sent = []
    logs = []
    result = { status: "accepted", messageId: "ses-message-id" }
  })

  it("renders the element into both body parts", async () => {
    expect(
      await createTestMailer().send({
        to: { email: "lukasz@example.net", name: "Łukasz" },
        subject: "Welcome",
        react: createElement(Greeting, { name: "Łukasz" }),
      }),
    ).toEqual({ status: "accepted", messageId: "ses-message-id" })

    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({
      from: "Reports <reports@example.com>",
      to: "=?UTF-8?B?xYF1a2Fzeg==?= <lukasz@example.net>",
      subject: "Welcome",
      text: "Hello, Łukasz.",
      html: expect.stringContaining("<p>Hello, Łukasz.</p>"),
    })
    expect(sent[0]).not.toHaveProperty("react")
  })

  it("applies the mailer's render options to every template", async () => {
    await createTestMailer(false, {
      wrap: element => createElement("main", null, createElement("h1", null, "Reports"), element),
    }).send({
      to: "reader@example.net",
      subject: "Welcome",
      react: createElement(Greeting, { name: "Reader" }),
    })

    expect(sent[0]?.html).toContain("<main><h1>Reports</h1><p>Hello, Reader.</p></main>")
    expect(sent[0]?.text).toBe("REPORTS\n\nHello, Reader.")
  })

  it("passes html and text messages through unchanged", async () => {
    await createTestMailer().send({ to: "reader@example.net", subject: "Hi", text: "Hi." })

    expect(sent[0]).toMatchObject({ subject: "Hi", text: "Hi." })
    expect(sent[0]).not.toHaveProperty("html")
  })

  it("renders before logging a dry run", async () => {
    expect(
      await createTestMailer(true).trySend({
        to: "reader@example.net",
        subject: "Welcome",
        react: createElement(Greeting, { name: "Reader" }),
      }),
    ).toEqual({ status: "skipped" })

    expect(sent).toHaveLength(0)
    expect(logs[0]?.details).toMatchObject({ text: "Hello, Reader." })
  })

  it("resolves an invalid-message result when an address has no email", async () => {
    const result = await createTestMailer().trySend({
      to: { email: undefined as unknown as string, name: "Reader" },
      subject: "Welcome",
      react: createElement(Greeting, { name: "Reader" }),
    })

    expect(result).toMatchObject({ status: "rejected", error: { code: "invalid-message" } })
    expect(sent).toHaveLength(0)
  })

  describe("render failures", () => {
    const message = { to: "reader@example.net", subject: "Broken", react: createElement(Broken) }

    it("throws an invalid-message EmailSendError from send", async () => {
      const error = await createTestMailer()
        .send(message)
        .catch((caught: unknown) => caught)

      expect(error).toBeInstanceOf(EmailSendError)
      expect(error).toMatchObject({ status: "rejected", code: "invalid-message" })
      expect(sent).toHaveLength(0)
    })

    it("resolves a rejected result from trySend", async () => {
      expect(await createTestMailer().trySend(message)).toEqual({
        status: "rejected",
        error: { code: "invalid-message", message: "The email could not be rendered." },
      })
      expect(sent).toHaveLength(0)
    })

    it("rejects in a dry run too, so template bugs surface locally", async () => {
      expect(await createTestMailer(true).trySend(message)).toMatchObject({ status: "rejected" })
    })

    it("logs only the error name, never its message", async () => {
      await createTestMailer().trySend(message)

      expect(logs).toEqual([
        {
          level: "warn",
          message: "Email send failed",
          details: { status: "rejected", code: "invalid-message", renderError: "TypeError" },
        },
      ])
      expect(JSON.stringify(logs)).not.toContain("secret@example.net")
    })
  })
})
