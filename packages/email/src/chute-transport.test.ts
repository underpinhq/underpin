import { afterAll, beforeEach, describe, expect, it } from "bun:test"
import { formatMessage } from "~/address"
import { createChuteTransport, EmailSendError, isRetryable } from "~/index"
import { createReactMailer } from "~/react"

interface ChuteResponse {
  status: number
  body: unknown
}

interface CapturedRequest {
  method: string
  path: string
  authorization: string | null
  body: Record<string, unknown>
}

const message = {
  from: "Reports <reports@example.com>",
  to: "reader@example.net",
  subject: "Your report is ready",
  text: "Your report is ready.",
}

const stored = { id: "msg_1", status: "queued" }

describe("createChuteTransport", () => {
  let requests: CapturedRequest[]
  let responses: ChuteResponse[]
  let sleeps: number[]

  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      requests.push({
        method: request.method,
        path: new URL(request.url).pathname,
        authorization: request.headers.get("authorization"),
        body: (await request.json()) as Record<string, unknown>,
      })
      const response = responses.shift() ?? { status: 202, body: stored }
      if (typeof response.body === "string") {
        return new Response(response.body, { status: response.status })
      }
      return Response.json(response.body, { status: response.status })
    },
  })

  const url = `http://localhost:${server.port}`

  function createTransport(options: { url?: string; timeoutMs?: number } = {}) {
    return createChuteTransport({
      url,
      apiKey: "chute_test_key",
      workspace: "open alternative",
      sleep: async ms => {
        sleeps.push(ms)
      },
      ...options,
    })
  }

  beforeEach(() => {
    requests = []
    responses = []
    sleeps = []
  })

  afterAll(() => server.stop(true))

  it("posts the email to the workspace's send route with the key", async () => {
    const result = await createTransport().send(
      formatMessage({
        from: { email: "reports@example.com", name: "Reports" },
        to: { email: "reader@example.net", name: "Łukasz" },
        replyTo: "support@example.com",
        subject: "Your report is ready",
        html: "<p>Your report is ready.</p>",
        text: "Your report is ready.",
        tags: { type: "report" },
      }),
    )

    expect(result).toEqual({ status: "accepted", messageId: "msg_1" })
    expect(requests).toEqual([
      {
        method: "POST",
        path: "/v1/workspaces/open%20alternative/emails/send",
        authorization: "Bearer chute_test_key",
        body: {
          to: "reader@example.net",
          from: "Reports <reports@example.com>",
          replyTo: "support@example.com",
          subject: "Your report is ready",
          html: "<p>Your report is ready.</p>",
          text: "Your report is ready.",
          dedupeKey: expect.any(String),
        },
      },
    ])
  })

  it("keeps a path in the base URL", async () => {
    await createTransport({ url: `${url}/chute/` }).send(message)

    expect(requests[0]?.path).toBe("/chute/v1/workspaces/open%20alternative/emails/send")
  })

  it("makes a dedupe key for each send without one", async () => {
    const transport = createTransport()
    await transport.send(message)
    await transport.send(message)

    expect(requests[0]?.body.dedupeKey).toEqual(expect.any(String))
    expect(requests[0]?.body.dedupeKey).not.toBe(requests[1]?.body.dedupeKey)
  })

  it("sends the caller's dedupe key, so a later send of the same email reuses it", async () => {
    const transport = createTransport()
    await transport.send({ ...message, dedupeKey: "report-ready-user_1" })
    await transport.send({ ...message, dedupeKey: "report-ready-user_1" })

    expect(requests.map(request => request.body.dedupeKey)).toEqual([
      "report-ready-user_1",
      "report-ready-user_1",
    ])
  })

  it("accepts an email Chute skipped, with the reason it gave", async () => {
    responses = [
      { status: 202, body: { id: "msg_2", status: "skipped", skipReason: "unsubscribed" } },
    ]

    expect(await createTransport().send(message)).toEqual({
      status: "accepted",
      messageId: "msg_2",
      skipReason: "unsubscribed",
    })
  })

  it("accepts a skipped email without a reason as skipped for an unknown reason", async () => {
    responses = [{ status: 202, body: { id: "msg_2", status: "skipped", skipReason: null } }]

    expect(await createTransport().send(message)).toEqual({
      status: "accepted",
      messageId: "msg_2",
      skipReason: "unknown",
    })
  })

  it("reads a skip reason it does not know as unknown", async () => {
    responses = [{ status: 202, body: { id: "msg_2", status: "skipped", skipReason: "bounced" } }]

    expect(await createTransport().send(message)).toEqual({
      status: "accepted",
      messageId: "msg_2",
      skipReason: "unknown",
    })
  })

  it("rejects an email Chute already marked failed", async () => {
    responses = [{ status: 202, body: { id: "msg_3", status: "failed" } }]

    expect(await createTransport().send(message)).toEqual({
      status: "rejected",
      error: { code: "ses-rejected", message: "Chute marked the email failed." },
    })
  })

  it("resolves a success without a message id as ambiguous, without retrying", async () => {
    responses = [{ status: 202, body: {} }]

    expect(await createTransport().send(message)).toMatchObject({
      status: "ambiguous",
      error: { code: "missing-message-id" },
    })
    expect(requests).toHaveLength(1)
  })

  it.each([400, 413])("rejects a %d as an invalid message once, without retrying", async status => {
    responses = [{ status, body: { code: "ERROR", message: "reader@example.net was refused" } }]

    const result = await createTransport().send(message)

    expect(result).toEqual({
      status: "rejected",
      error: { code: "invalid-message", message: expect.any(String), httpStatusCode: status },
    })
    expect(JSON.stringify(result)).not.toContain("reader@example.net")
    expect(isRetryable(result)).toBe(false)
    expect(requests).toHaveLength(1)
  })

  it.each([401, 403, 404])(
    "rejects a %d for good once, so no job queue resends it",
    async status => {
      responses = [{ status, body: { code: "ERROR", message: "reader@example.net was refused" } }]

      const result = await createTransport().send(message)

      expect(result).toEqual({
        status: "rejected",
        error: {
          code: "ses-rejected",
          message: expect.any(String),
          httpStatusCode: status,
          providerCode: `chute-${status}`,
        },
      })
      expect(JSON.stringify(result)).not.toContain("reader@example.net")
      expect(isRetryable(result)).toBe(false)
      expect(requests).toHaveLength(1)
    },
  )

  it.each(["invalid_format", "no_mail_host", "disposable", "blocked"])(
    "rejects an address Chute refused as %s for good, with the reason and message id",
    async reason => {
      responses = [
        {
          status: 422,
          body: {
            defined: true,
            code: "ADDRESS_REJECTED",
            status: 422,
            message: "Chute refused reader@example.net.",
            data: { reason, messageId: "msg_rejected" },
          },
        },
      ]

      const result = await createTransport().send(message)

      expect(result).toEqual({
        status: "rejected",
        error: {
          code: "address-rejected",
          message: "Chute refused the recipient's address.",
          httpStatusCode: 422,
          providerCode: "ADDRESS_REJECTED",
          rejectReason: reason,
          messageId: "msg_rejected",
        },
      })
      expect(JSON.stringify(result)).not.toContain("reader@example.net")
      expect(isRetryable(result)).toBe(false)
      expect(requests).toHaveLength(1)
    },
  )

  it("rejects an address for a reason this package does not know as unknown", async () => {
    responses = [
      { status: 422, body: { code: "ADDRESS_REJECTED", data: { reason: "greylisted" } } },
    ]

    const result = await createTransport().send(message)

    expect(result).toEqual({
      status: "rejected",
      error: {
        code: "address-rejected",
        message: expect.any(String),
        httpStatusCode: 422,
        providerCode: "ADDRESS_REJECTED",
        rejectReason: "unknown",
      },
    })
  })

  it.each([
    ["a body that is not JSON", "<html>Unprocessable</html>"],
    ["a body without data", { code: "ADDRESS_REJECTED" }],
    ["another code", { code: "VALIDATION", data: { reason: "blocked", messageId: "msg_1" } }],
    [
      "an empty message id",
      { code: "ADDRESS_REJECTED", data: { reason: "blocked", messageId: "" } },
    ],
  ])("rejects a 422 with %s as a refused address for good", async (_, body) => {
    responses = [{ status: 422, body }]

    const result = await createTransport().send(message)

    expect(result).toEqual({
      status: "rejected",
      error: {
        code: "address-rejected",
        message: expect.any(String),
        httpStatusCode: 422,
        providerCode: "ADDRESS_REJECTED",
        rejectReason: expect.any(String),
      },
    })
    expect("error" in result && result.error.messageId).toBeFalsy()
    expect(isRetryable(result)).toBe(false)
    expect(sleeps).toEqual([])
    expect(requests).toHaveLength(1)
  })

  it("retries a server error three times over about 10 seconds with the same dedupe key", async () => {
    responses = [
      { status: 503, body: {} },
      { status: 500, body: {} },
      { status: 502, body: {} },
    ]

    const result = await createTransport().send(message)

    expect(result).toEqual({ status: "accepted", messageId: "msg_1" })
    expect(sleeps).toEqual([1000, 3000, 6000])
    expect(new Set(requests.map(request => request.body.dedupeKey)).size).toBe(1)
  })

  it("resolves an unconfirmed send after the last retry fails", async () => {
    responses = Array.from({ length: 4 }, () => ({ status: 500, body: {} }))

    const result = await createTransport().send(message)

    expect(result).toEqual({
      status: "ambiguous",
      error: {
        code: "send-unconfirmed",
        message: "Chute did not confirm the send.",
        httpStatusCode: 500,
      },
    })
    expect(requests).toHaveLength(4)
    expect(isRetryable(result)).toBe(true)
  })

  it("retries a rate limit and resolves it as throttled when it persists", async () => {
    responses = Array.from({ length: 4 }, () => ({ status: 429, body: {} }))

    expect(await createTransport().send(message)).toMatchObject({
      status: "rejected",
      error: { code: "throttled", httpStatusCode: 429 },
    })
    expect(requests).toHaveLength(4)
  })

  it("retries when Chute is unreachable, then resolves an unconfirmed send", async () => {
    const result = await createTransport({ url: "http://127.0.0.1:9" }).send(message)

    expect(result).toEqual({
      status: "ambiguous",
      error: { code: "send-unconfirmed", message: "Chute did not confirm the send." },
    })
    expect(sleeps).toEqual([1000, 3000, 6000])
  })

  it.each([
    [{ to: ["reader@example.net", "other@example.net"] }, "one To recipient"],
    [{ cc: "team@example.net" }, "no Cc or Bcc"],
    [{ bcc: "archive@example.net" }, "no Cc or Bcc"],
    [{ replyTo: ["a@example.com", "b@example.com"] }, "at most one reply-to"],
    [{ headers: { "List-Unsubscribe": "<https://example.com/u>" } }, "no custom headers"],
  ])("refuses %j before any request", async (part, reason) => {
    const result = await createTransport().send({ ...message, ...part })

    expect(result).toEqual({
      status: "rejected",
      error: { code: "invalid-message", message: `Chute sends emails with ${reason}.` },
    })
    expect(requests).toHaveLength(0)
  })

  it("sends the topic, so Chute checks the reader's subscription", async () => {
    await createTransport().send({ ...message, topic: "weekly-report" })

    expect(requests[0]?.body).toMatchObject({ topic: "weekly-report" })
  })

  it("sends no topic field for an email without one", async () => {
    await createTransport().send(message)

    expect(requests[0]?.body).not.toHaveProperty("topic")
  })

  it("leaves out the one-click headers of a topic email, as Chute adds its own", async () => {
    const result = await createTransport().send({
      ...message,
      topic: "weekly-report",
      headers: {
        "list-unsubscribe": "<https://example.com/u>",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    })

    expect(result).toEqual({ status: "accepted", messageId: "msg_1" })
    expect(requests[0]?.body).not.toHaveProperty("headers")
  })

  it("refuses any other header on a topic email before any request", async () => {
    const result = await createTransport().send({
      ...message,
      topic: "weekly-report",
      headers: { "List-Unsubscribe": "<https://example.com/u>", "X-Campaign": "spring" },
    })

    expect(result).toEqual({
      status: "rejected",
      error: { code: "invalid-message", message: "Chute sends emails with no custom headers." },
    })
    expect(requests).toHaveLength(0)
  })

  it("refuses an empty topic before any request", async () => {
    const result = await createTransport().send({ ...message, topic: "" })

    expect(result).toEqual({
      status: "rejected",
      error: { code: "invalid-message", message: "Chute sends emails with a topic key, if any." },
    })
    expect(requests).toHaveLength(0)
  })

  it("sends the scheduled time as an ISO 8601 string", async () => {
    const scheduledAt = new Date("2026-12-25T09:00:00.000Z")
    await createTransport().send({ ...message, scheduledAt })

    expect(requests[0]?.body).toMatchObject({ scheduledAt: "2026-12-25T09:00:00.000Z" })
  })

  it("refuses an invalid scheduled time before any request", async () => {
    const result = await createTransport().send({ ...message, scheduledAt: new Date("soon") })

    expect(result).toEqual({
      status: "rejected",
      error: {
        code: "invalid-message",
        message: "Chute sends emails with a valid scheduledAt, if any.",
      },
    })
    expect(requests).toHaveLength(0)
  })

  it("passes a topic from the mailer to Chute", async () => {
    const mailer = createReactMailer({
      transport: createTransport(),
      from: "reports@example.com",
      logger: { info: () => {}, warn: () => {} },
    })

    await mailer.send({ to: "reader@example.net", subject: "Hi", text: "Hi", topic: "alerts" })

    expect(requests[0]?.body).toMatchObject({ topic: "alerts" })
  })

  it("feeds the mailer's send and trySend", async () => {
    const mailer = createReactMailer({
      transport: createTransport(),
      from: "reports@example.com",
      logger: { info: () => {}, warn: () => {} },
    })

    expect(await mailer.send({ to: "reader@example.net", subject: "Hi", text: "Hi" })).toEqual({
      status: "accepted",
      messageId: "msg_1",
    })

    responses = [{ status: 400, body: {} }]
    expect(
      await mailer.trySend({ to: "reader@example.net", subject: "Hi", text: "Hi" }),
    ).toMatchObject({ status: "rejected", error: { code: "invalid-message" } })

    responses = [{ status: 403, body: {} }]
    await expect(
      mailer.send({ to: "reader@example.net", subject: "Hi", text: "Hi" }),
    ).rejects.toThrow(EmailSendError)
  })
})
