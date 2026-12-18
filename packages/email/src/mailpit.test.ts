import { afterAll, beforeEach, describe, expect, it } from "bun:test"
import { formatMessage } from "~/address"
import { createMailpitTransport } from "~/index"

interface MailpitResponse {
  status: number
  body: unknown
}

const message = {
  from: "Reports <reports@example.com>",
  to: "reader@example.net",
  subject: "Your report is ready",
  text: "Your report is ready.",
}

describe("createMailpitTransport", () => {
  let requests: { path: string; body: unknown }[]
  let response: MailpitResponse

  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      requests.push({ path: new URL(request.url).pathname, body: await request.json() })
      return Response.json(response.body, { status: response.status })
    },
  })

  const url = `http://localhost:${server.port}`

  beforeEach(() => {
    requests = []
    response = { status: 200, body: { ID: "mailpit-id" } }
  })

  afterAll(() => server.stop(true))

  it("posts the email to the send API and resolves Mailpit's message ID", async () => {
    const result = await createMailpitTransport({ url }).send(message)

    expect(result).toEqual({ status: "accepted", messageId: "mailpit-id" })
    expect(requests).toEqual([
      {
        path: "/api/v1/send",
        body: {
          From: { Email: "reports@example.com", Name: "Reports" },
          To: [{ Email: "reader@example.net" }],
          Subject: "Your report is ready",
          Text: "Your report is ready.",
        },
      },
    ])
  })

  it("splits every address into Mailpit's fields and moves tags into a header", async () => {
    // The name must span multiple encoded words to test decoding.
    const name = "Zażółć gęślą jaźń, Zażółć gęślą jaźń"

    const email = formatMessage({
      from: { email: "reports@example.com", name: "Reports" },
      to: { email: "lukasz@example.net", name },
      cc: { email: "team@example.net", name: "Team, Reports" },
      bcc: { email: "archive@example.com", name: "Archive" },
      replyTo: ["support@example.com"],
      subject: "Your report is ready",
      html: "<p>Your report is ready.</p>",
      tags: { type: "weekly-digest", site: "site_1" },
      headers: { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    })

    await createMailpitTransport({ url }).send(email)

    expect(email.to).toContain("?= =?UTF-8?B?")
    expect(requests[0]?.body).toEqual({
      From: { Email: "reports@example.com", Name: "Reports" },
      To: [{ Email: "lukasz@example.net", Name: name }],
      Cc: [{ Email: "team@example.net", Name: "Team, Reports" }],
      Bcc: ["archive@example.com"],
      ReplyTo: [{ Email: "support@example.com" }],
      Subject: "Your report is ready",
      HTML: "<p>Your report is ready.</p>",
      Headers: {
        "X-SES-MESSAGE-TAGS": "type=weekly-digest, site=site_1",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    })
  })

  it("refuses a scheduled email before any request, so it never goes out early", async () => {
    const result = await createMailpitTransport({ url }).send({
      ...message,
      scheduledAt: new Date(),
    })

    expect(result).toEqual({
      status: "rejected",
      error: { code: "invalid-message", message: "Mailpit cannot schedule an email." },
    })
    expect(requests).toHaveLength(0)
  })

  it("keeps a path in the base URL", async () => {
    await createMailpitTransport({ url: `${url}/mailpit/` }).send(message)

    expect(requests[0]?.path).toBe("/mailpit/api/v1/send")
  })

  it("rejects the email when Mailpit answers 400", async () => {
    response = { status: 400, body: { Error: "no recipients (to, cc, bcc) set" } }

    expect(await createMailpitTransport({ url }).send(message)).toEqual({
      status: "rejected",
      error: {
        code: "invalid-message",
        message: "Mailpit refused the email.",
        httpStatusCode: 400,
      },
    })
  })

  it("resolves an unconfirmed send when Mailpit answers 500", async () => {
    response = { status: 500, body: {} }

    expect(await createMailpitTransport({ url }).send(message)).toMatchObject({
      status: "ambiguous",
      error: { code: "send-unconfirmed", httpStatusCode: 500 },
    })
  })

  it("resolves an unconfirmed send when Mailpit is not running", async () => {
    const result = await createMailpitTransport({ url: "http://127.0.0.1:9" }).send(message)

    expect(result).toEqual({
      status: "ambiguous",
      error: {
        code: "send-unconfirmed",
        message: "Mailpit did not confirm the send. Check that it runs at http://127.0.0.1:9.",
      },
    })
  })

  it("resolves a missing message ID as ambiguous", async () => {
    response = { status: 200, body: {} }

    expect(await createMailpitTransport({ url }).send(message)).toMatchObject({
      status: "ambiguous",
      error: { code: "missing-message-id" },
    })
  })
})
