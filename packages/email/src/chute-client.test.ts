import { afterAll, beforeEach, describe, expect, it } from "bun:test"
import {
  type ChuteContact,
  type ChuteOptions,
  type ChuteSubscribeInput,
  type ChuteSubscribeResult,
  type ChuteUpsertContactResult,
  ChuteAddressRejectedError,
  ChuteError,
  ChuteResubscribeError,
  createChute,
  createChuteClient,
} from "~/chute"

interface ChuteResponse {
  status: number
  body: unknown
  delayMs?: number
}

interface CapturedRequest {
  method: string
  path: string
  authorization: string | null
  contentType: string | null
  body: string
}

const contactPath = "/v1/workspaces/open%20alternative/contacts/reader%2Bnews%40example.net"

function subscription(key: string, isSubscribed: boolean) {
  return {
    topic: { id: `topic_${key}`, key, name: key, kind: "notification" },
    status: isSubscribed ? "subscribed" : "unsubscribed",
    source: "api",
    changedAt: "2026-12-03T10:00:00.000Z",
    isSubscribed,
  }
}

const contact: ChuteContact = {
  id: "contact_1",
  email: "reader+news@example.net",
  firstName: "Ada",
  lastName: null,
  status: "pending",
  properties: { verification: true },
  source: "footer",
  lastClickedAt: null,
  createdAt: "2026-12-04T10:00:00.000Z",
  updatedAt: "2026-12-04T10:00:00.000Z",
  workspaceId: "workspace_1",
}

const subscriptions = {
  data: [subscription("weekly-report", true), subscription("product-updates", false)],
}

describe("createChuteClient", () => {
  let requests: CapturedRequest[]
  let responses: ChuteResponse[]

  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url)
      requests.push({
        method: request.method,
        path: url.pathname,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body: await request.text(),
      })
      const response = responses.shift() ?? { status: 200, body: subscriptions }
      if (response.delayMs) await Bun.sleep(response.delayMs)
      return typeof response.body === "string"
        ? new Response(response.body, { status: response.status })
        : Response.json(response.body, { status: response.status })
    },
  })

  const url = `http://localhost:${server.port}`
  const email = "reader+news@example.net"

  function createClient(options: Partial<ChuteOptions> = {}) {
    return createChuteClient({
      url,
      apiKey: "chute_test_key",
      workspace: "open alternative",
      ...options,
    })
  }

  beforeEach(() => {
    requests = []
    responses = []
  })

  afterAll(() => server.stop(true))

  describe("getPreferences", () => {
    it("reads each topic's choice from the contact's subscriptions", async () => {
      const preferences = await createClient().getPreferences(email)

      expect(preferences).toEqual({ "weekly-report": true, "product-updates": false })
      expect(requests).toEqual([
        {
          method: "GET",
          path: `${contactPath}/subscriptions`,
          authorization: "Bearer chute_test_key",
          contentType: null,
          body: "",
        },
      ])
    })

    it("resolves no topics when the workspace has none", async () => {
      responses.push({ status: 200, body: { data: [] } })

      expect(await createClient().getPreferences(email)).toEqual({})
    })

    it("keeps the base URL's path, with or without a trailing slash", async () => {
      await createClient({ url: `${url}/api` }).getPreferences(email)
      await createClient({ url: `${url}/api/` }).getPreferences(email)

      expect(requests.map(request => request.path)).toEqual([
        `/api${contactPath}/subscriptions`,
        `/api${contactPath}/subscriptions`,
      ])
    })
  })

  describe("setPreference", () => {
    it("sends one change and resolves every topic's choice after it", async () => {
      responses.push({
        status: 200,
        body: {
          data: [subscription("weekly-report", false), subscription("product-updates", false)],
        },
      })

      const preferences = await createClient().setPreference(email, "weekly-report", false)

      expect(preferences).toEqual({ "weekly-report": false, "product-updates": false })
      expect(requests[0]?.method).toBe("PATCH")
      expect(requests[0]?.path).toBe(`${contactPath}/subscriptions`)
      expect(requests[0]?.contentType).toBe("application/json")
      expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
        subscriptions: [{ topic: "weekly-report", status: "unsubscribed" }],
      })
    })

    it("subscribes the reader to the topic", async () => {
      await createClient().setPreference(email, "product-updates", true)

      expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
        subscriptions: [{ topic: "product-updates", status: "subscribed" }],
      })
    })

    it("throws a ChuteResubscribeError when only the reader can subscribe again", async () => {
      responses.push({ status: 409, body: { code: "CONFLICT", message: "reader complained" } })

      const error = await createClient()
        .setPreference(email, "weekly-report", true)
        .catch((error: unknown) => error)

      expect(error).toBeInstanceOf(ChuteResubscribeError)
      expect(error).toBeInstanceOf(ChuteError)
      expect(error).toMatchObject({ name: "ChuteResubscribeError", status: 409 })
    })

    it("throws a ChuteError with the status for an unknown topic", async () => {
      responses.push({ status: 400, body: { code: "BAD_REQUEST", message: "Unknown topic" } })

      const error = await createClient()
        .setPreference(email, "missing", true)
        .catch((error: unknown) => error)

      expect(error).toBeInstanceOf(ChuteError)
      expect(error).not.toBeInstanceOf(ChuteResubscribeError)
      expect(error).toMatchObject({ name: "ChuteError", status: 400 })
    })
  })

  describe("getPreferencesUrl", () => {
    it("posts without a body and resolves the link", async () => {
      responses.push({ status: 200, body: { url: "https://email.example.com/preferences/abc" } })

      const link = await createClient().getPreferencesUrl(email)

      expect(link).toBe("https://email.example.com/preferences/abc")
      expect(requests[0]).toMatchObject({
        method: "POST",
        path: `${contactPath}/preferences-url`,
        contentType: null,
        body: "",
      })
    })

    it("throws a ChuteError when the answer has no link", async () => {
      responses.push({ status: 200, body: {} })

      await expect(createClient().getPreferencesUrl(email)).rejects.toThrow(
        new ChuteError("Chute answered without a preferences link."),
      )
    })
  })

  describe("deleteContact", () => {
    it("deletes the contact by address and resolves true", async () => {
      responses.push({ status: 200, body: contact })

      expect(await createClient().deleteContact(email)).toBe(true)
      expect(requests).toEqual([
        {
          method: "DELETE",
          path: contactPath,
          authorization: "Bearer chute_test_key",
          contentType: null,
          body: "",
        },
      ])
    })

    it("resolves false when Chute has no contact for the address", async () => {
      responses.push({
        status: 404,
        body: { code: "NOT_FOUND", message: `No contact "${email}".` },
      })

      expect(await createClient().deleteContact(email)).toBe(false)
      expect(requests.map(request => [request.method, request.path])).toEqual([
        ["DELETE", contactPath],
      ])
    })

    it("throws a ChuteError on a 404 for a workspace the key cannot reach", async () => {
      responses.push({
        status: 404,
        body: {
          code: "NOT_FOUND",
          message: 'No workspace "open alternative" is reachable by this caller.',
        },
      })

      await expect(createClient().deleteContact(email)).rejects.toMatchObject({
        name: "ChuteError",
        status: 404,
      })
    })

    it("throws a ChuteError with the status when Chute refuses the key", async () => {
      responses.push({ status: 403, body: { code: "FORBIDDEN", message: "Missing scope" } })

      await expect(createClient().deleteContact(email)).rejects.toMatchObject({
        name: "ChuteError",
        status: 403,
      })
    })

    it("throws a ChuteError without a request for a value that is not an address", async () => {
      await expect(createClient().deleteContact("..")).rejects.toThrow(
        new ChuteError("The reader's email is not an address."),
      )
      expect(requests).toEqual([])
    })

    it("throws a ChuteError when Chute cannot be reached", async () => {
      await expect(
        createClient({ url: "http://localhost:1" }).deleteContact(email),
      ).rejects.toMatchObject({ name: "ChuteError", status: undefined })
    })
  })

  describe("subscribe", () => {
    const subscribePath = "/v1/workspaces/open%20alternative/contacts/subscribe"

    function sendSignup(input: ChuteSubscribeInput) {
      responses.push({
        status: 200,
        body: { result: "suppressed", contact: null, messageId: null },
      })
      return createClient().subscribe(input)
    }

    it("posts the signup and resolves a pending confirmation", async () => {
      const answer: ChuteSubscribeResult = {
        result: "pending_confirmation",
        contact,
        messageId: "msg_1",
      }
      responses.push({ status: 200, body: answer })
      const input = {
        email,
        firstName: "Ada",
        properties: { verification: true },
        source: "footer",
        topics: ["newsletter"],
        ipAddress: "203.0.113.7",
        userAgent: "Mozilla/5.0",
        pageUrl: "https://example.com/newsletter",
      }

      const result = await createClient().subscribe(input)

      expect(result).toEqual(answer)
      expect(requests).toEqual([
        {
          method: "POST",
          path: subscribePath,
          authorization: "Bearer chute_test_key",
          contentType: "application/json",
          body: JSON.stringify(input),
        },
      ])
    })

    it("passes doubleOptIn and resolves a subscribed reader without a confirmation", async () => {
      const answer: ChuteSubscribeResult = {
        result: "subscribed",
        contact: { ...contact, status: "active" },
        messageId: null,
      }
      responses.push({ status: 200, body: answer })

      const result = await createClient().subscribe({ email, doubleOptIn: false })

      expect(result).toEqual(answer)
      expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ email, doubleOptIn: false })
    })

    it("sends one IP address and leaves out a list or a value that is not an address", async () => {
      await sendSignup({ email, ipAddress: " 203.0.113.7 " })
      await sendSignup({ email, ipAddress: "2001:db8::1" })
      await sendSignup({ email, ipAddress: "198.51.100.1, 203.0.113.7" })
      await sendSignup({ email, ipAddress: "unknown" })

      expect(requests.map(request => JSON.parse(request.body).ipAddress)).toEqual([
        "203.0.113.7",
        "2001:db8::1",
        undefined,
        undefined,
      ])
    })

    it("cuts the user agent to Chute's 1000 characters", async () => {
      await sendSignup({ email, userAgent: "a".repeat(1001) })

      expect(JSON.parse(requests[0]?.body ?? "").userAgent).toBe("a".repeat(1000))
    })

    it("leaves out a page URL that is not a URL or is over 2048 characters", async () => {
      await sendSignup({ email, pageUrl: "/newsletter" })
      await sendSignup({ email, pageUrl: `https://example.com/${"a".repeat(2029)}` })
      await sendSignup({ email, pageUrl: "https://example.com/newsletter" })

      expect(requests.map(request => JSON.parse(request.body).pageUrl)).toEqual([
        undefined,
        undefined,
        "https://example.com/newsletter",
      ])
    })

    it("leaves out blank names and trims the rest to Chute's 200 characters", async () => {
      await sendSignup({ email, firstName: "  ", lastName: "" })
      await sendSignup({ email, firstName: " Ada ", lastName: "b".repeat(201) })

      expect(requests.map(request => JSON.parse(request.body))).toEqual([
        { email },
        { email, firstName: "Ada", lastName: "b".repeat(200) },
      ])
    })

    it("resolves a reader who was already subscribed", async () => {
      const answer: ChuteSubscribeResult = {
        result: "already_subscribed",
        contact,
        messageId: null,
      }
      responses.push({ status: 200, body: answer })

      expect(await createClient().subscribe({ email })).toEqual(answer)
    })

    it("resolves a suppressed address without a contact", async () => {
      const answer: ChuteSubscribeResult = { result: "suppressed", contact: null, messageId: null }
      responses.push({ status: 200, body: answer })

      expect(await createClient().subscribe({ email })).toEqual(answer)
    })

    it("throws a ChuteAddressRejectedError with Chute's reason for a refused address", async () => {
      responses.push({
        status: 422,
        body: {
          code: "ADDRESS_REJECTED",
          message: `refused ${email}`,
          data: { reason: "disposable" },
        },
      })

      const error = await createClient()
        .subscribe({ email })
        .catch((error: unknown) => error)

      expect(error).toBeInstanceOf(ChuteAddressRejectedError)
      expect(error).toBeInstanceOf(ChuteError)
      expect(error).toMatchObject({
        name: "ChuteAddressRejectedError",
        status: 422,
        reason: "disposable",
        message: "Chute refused the reader's address.",
      })
    })

    it("names the reason unknown for a rejection Chute did not explain", async () => {
      responses.push({ status: 422, body: { code: "ADDRESS_REJECTED", data: { reason: "new" } } })

      await expect(createClient().subscribe({ email })).rejects.toMatchObject({
        reason: "unknown",
      })
    })

    it("throws a plain ChuteError for another 422", async () => {
      responses.push({ status: 422, body: { code: "UNPROCESSABLE_CONTENT" } })

      const error = await createClient()
        .subscribe({ email })
        .catch((error: unknown) => error)

      expect(error).not.toBeInstanceOf(ChuteAddressRejectedError)
      expect(error).toMatchObject({ name: "ChuteError", status: 422 })
    })

    it("throws a ChuteError with the status for an unknown topic or a workspace not set up", async () => {
      responses.push({ status: 400, body: { code: "BAD_REQUEST", message: "Unknown topic" } })

      await expect(createClient().subscribe({ email, topics: ["missing"] })).rejects.toMatchObject({
        name: "ChuteError",
        status: 400,
      })
    })

    it("throws a ChuteError with the status when rate limited, after one attempt", async () => {
      responses.push({ status: 429, body: { code: "TOO_MANY_REQUESTS" } })

      await expect(createClient().subscribe({ email })).rejects.toMatchObject({
        name: "ChuteError",
        status: 429,
      })
      expect(requests).toHaveLength(1)
    })

    it("throws a ChuteError without a status when Chute does not answer in time", async () => {
      responses.push({ status: 200, body: { result: "suppressed" }, delayMs: 200 })

      await expect(createClient({ timeoutMs: 20 }).subscribe({ email })).rejects.toThrow(
        new ChuteError("Chute did not answer."),
      )
    })

    it("throws a ChuteError when Chute cannot be reached", async () => {
      await expect(
        createClient({ url: "http://localhost:1" }).subscribe({ email }),
      ).rejects.toMatchObject({ name: "ChuteError", status: undefined })
    })

    it.each([
      ["an unknown result", { result: "queued", contact, messageId: null }],
      [
        "a subscribed result without a contact",
        { result: "subscribed", contact: null, messageId: null },
      ],
      ["no message id field", { result: "suppressed", contact: null }],
      [
        "a suppressed result with a message id",
        { result: "suppressed", contact: null, messageId: "msg_1" },
      ],
    ])("throws a ChuteError for %s", async (_, body) => {
      responses.push({ status: 200, body })

      await expect(createClient().subscribe({ email })).rejects.toThrow(
        new ChuteError("Chute answered without a subscribe result."),
      )
    })
  })

  describe("upsertContact", () => {
    it("puts the contact and resolves it with whether Chute created it", async () => {
      const answer: ChuteUpsertContactResult = {
        contact: { ...contact, properties: { plan: "pro" } },
        created: false,
      }
      responses.push({ status: 200, body: answer })
      const input = {
        email,
        firstName: "Ada",
        lastName: null,
        properties: { plan: "pro", trial: null },
        source: "polar",
      }

      const result = await createClient().upsertContact(input)

      expect(result).toEqual(answer)
      expect(requests).toEqual([
        {
          method: "PUT",
          path: "/v1/workspaces/open%20alternative/contacts",
          authorization: "Bearer chute_test_key",
          contentType: "application/json",
          body: JSON.stringify(input),
        },
      ])
    })

    it("throws a ChuteAddressRejectedError with Chute's reason for a refused address", async () => {
      responses.push({
        status: 422,
        body: { code: "ADDRESS_REJECTED", data: { reason: "no_mail_host" } },
      })

      const error = await createClient()
        .upsertContact({ email })
        .catch((error: unknown) => error)

      expect(error).toBeInstanceOf(ChuteAddressRejectedError)
      expect(error).toMatchObject({ status: 422, reason: "no_mail_host" })
    })

    it("throws a ChuteError with the status for a property that breaks the schema", async () => {
      responses.push({ status: 400, body: { code: "BAD_REQUEST", message: "Unknown property" } })

      await expect(
        createClient().upsertContact({ email, properties: { missing: 1 } }),
      ).rejects.toMatchObject({ name: "ChuteError", status: 400 })
    })

    it("throws a ChuteError for an answer without a contact", async () => {
      responses.push({ status: 200, body: { contact, created: "yes" } })

      await expect(createClient().upsertContact({ email })).rejects.toThrow(
        new ChuteError("Chute answered without a contact."),
      )
    })
  })

  describe("failures", () => {
    it("throws a ChuteError with the status for a refusal other than 409", async () => {
      responses.push({ status: 404, body: { code: "NOT_FOUND", message: "Workspace not found" } })

      const error = await createClient()
        .getPreferences(email)
        .catch((error: unknown) => error)

      expect(error).toBeInstanceOf(ChuteError)
      expect(error).not.toBeInstanceOf(ChuteResubscribeError)
      expect(error).toMatchObject({ name: "ChuteError", status: 404 })
    })

    it("throws a ChuteError without a request for an email that is not an address", async () => {
      await expect(createClient().getPreferences("..")).rejects.toThrow(
        new ChuteError("The reader's email is not an address."),
      )
      expect(requests).toEqual([])
    })

    it("throws a ChuteError with the status for a server error, without Chute's message", async () => {
      responses.push({ status: 500, body: { message: `failed for ${email}` } })

      const error = await createClient()
        .getPreferences(email)
        .catch((error: unknown) => error)

      expect(error).toBeInstanceOf(ChuteError)
      expect(error).toMatchObject({ status: 500, message: "Chute answered 500." })
    })

    it("throws a ChuteError without a status when Chute does not answer in time", async () => {
      responses.push({ status: 200, body: subscriptions, delayMs: 200 })

      const error = await createClient({ timeoutMs: 20 })
        .getPreferences(email)
        .catch((error: unknown) => error)

      expect(error).toBeInstanceOf(ChuteError)
      expect(error).toMatchObject({ status: undefined, message: "Chute did not answer." })
    })

    it("throws a ChuteError when Chute cannot be reached", async () => {
      const error = await createClient({ url: "http://localhost:1" })
        .getPreferences(email)
        .catch((error: unknown) => error)

      expect(error).toBeInstanceOf(ChuteError)
      expect(error).toMatchObject({ status: undefined })
    })

    it("throws a ChuteError for a body that is not JSON", async () => {
      responses.push({ status: 200, body: "<html>Bad gateway</html>" })

      await expect(createClient().getPreferences(email)).rejects.toThrow(
        new ChuteError("Chute answered without subscriptions."),
      )
    })

    it("throws a ChuteError for a subscription without a topic key or choice", async () => {
      responses.push({ status: 200, body: { data: [{ topic: { key: "weekly-report" } }] } })

      await expect(createClient().getPreferences(email)).rejects.toThrow(
        new ChuteError("Chute answered with a malformed subscription."),
      )
    })
  })

  describe("createChute", () => {
    it("gives the client and the transport from one config", async () => {
      responses.push({ status: 202, body: { id: "msg_1", status: "queued" } })
      const chute = createChute({ url, apiKey: "chute_test_key", workspace: "open alternative" })

      const result = await chute.transport.send({
        from: "reports@example.com",
        to: email,
        subject: "Your report is ready",
        text: "Your report is ready.",
      })
      const preferences = await chute.getPreferences(email)

      expect(result).toEqual({ status: "accepted", messageId: "msg_1" })
      expect(preferences).toEqual({ "weekly-report": true, "product-updates": false })
      expect(requests.map(request => [request.method, request.path])).toEqual([
        ["POST", "/v1/workspaces/open%20alternative/emails"],
        ["GET", `${contactPath}/subscriptions`],
      ])
    })
  })
})
