import { beforeEach, describe, expect, it } from "bun:test"
import { type MailerSendResult, sendWithRetry } from "~/index"

const accepted: MailerSendResult = { status: "accepted", messageId: "ses-message-id" }

const throttled: MailerSendResult = {
  status: "rejected",
  error: { code: "throttled", message: "Amazon SES throttled the send.", httpStatusCode: 429 },
}

const refused: MailerSendResult = {
  status: "rejected",
  error: { code: "ses-rejected", message: "Amazon SES refused the email.", httpStatusCode: 400 },
}

const message = { to: "lukasz@example.net", subject: "Your sign-in link", text: "Sign in." }

describe("sendWithRetry", () => {
  let results: MailerSendResult[]
  let tries: number
  let waits: number[]

  const mailer = {
    async trySend() {
      tries++
      return results.shift() ?? accepted
    },
  }

  async function sleep(ms: number) {
    waits.push(ms)
  }

  beforeEach(() => {
    results = []
    tries = 0
    waits = []
  })

  it("sends once when the first try is accepted", async () => {
    const result = await sendWithRetry(mailer, message, { sleep })

    expect(result).toEqual(accepted)
    expect(tries).toBe(1)
    expect(waits).toEqual([])
  })

  it("tries again after each default delay while the failure is retryable", async () => {
    results = [throttled, throttled]

    const result = await sendWithRetry(mailer, message, { sleep })

    expect(result).toEqual(accepted)
    expect(tries).toBe(3)
    expect(waits).toEqual([500, 1500])
  })

  it("resolves the last failure after the final try", async () => {
    results = [throttled, throttled, throttled]

    const result = await sendWithRetry(mailer, message, { sleep })

    expect(result).toEqual(throttled)
    expect(tries).toBe(3)
  })

  it("stops at a failure that is not retryable", async () => {
    results = [throttled, refused]

    const result = await sendWithRetry(mailer, message, { sleep })

    expect(result).toEqual(refused)
    expect(tries).toBe(2)
    expect(waits).toEqual([500])
  })

  it("counts a dry run as sent", async () => {
    results = [{ status: "skipped" }]

    const result = await sendWithRetry(mailer, message, { sleep })

    expect(result).toEqual({ status: "skipped" })
    expect(tries).toBe(1)
  })

  it("uses the given delays", async () => {
    results = [throttled, throttled, throttled]

    await sendWithRetry(mailer, message, { delaysMs: [100], sleep })

    expect(tries).toBe(2)
    expect(waits).toEqual([100])
  })
})
