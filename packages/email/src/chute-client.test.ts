import { afterAll, beforeEach, describe, expect, it } from "bun:test"
import {
  type ChuteOptions,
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
