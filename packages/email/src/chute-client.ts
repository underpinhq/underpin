import { type ChuteOptions, createChuteRequest } from "./chute-transport.js"
import { isRecord } from "./internal.js"

// Whether the reader gets each topic's emails, keyed by topic key.
export type ChutePreferences = Record<string, boolean>

export interface ChuteClient {
  // Reads the reader's choice for every topic. A reader Chute has no contact for gets each
  // topic's default, and no contact is created.
  getPreferences(email: string): Promise<ChutePreferences>
  // Turns one topic on or off and resolves every topic's choice after the change.
  setPreference(email: string, topic: string, subscribed: boolean): Promise<ChutePreferences>
  // The reader's link to Chute's preferences page. It never expires.
  getPreferencesUrl(email: string): Promise<string>
}

// A call that failed: a timeout, a network error, an answer Chute could not give, or a body
// without the expected shape. `status` is the HTTP status, when Chute answered.
export class ChuteError extends Error {
  readonly status: number | undefined

  constructor(message: string, status?: number) {
    super(message)
    this.name = "ChuteError"
    this.status = status
  }
}

// The reader complained or unsubscribed from everything, so only the reader can subscribe again,
// from Chute's preferences page.
export class ChuteResubscribeError extends ChuteError {
  constructor() {
    super("Only the reader can subscribe again, from the preferences page.", 409)
    this.name = "ChuteResubscribeError"
  }
}

function toPreferences(body: unknown): ChutePreferences {
  const data = isRecord(body) ? body.data : undefined
  if (!Array.isArray(data)) throw new ChuteError("Chute answered without subscriptions.")

  const preferences: ChutePreferences = {}

  for (const item of data) {
    const key = isRecord(item) && isRecord(item.topic) ? item.topic.key : undefined

    if (typeof key !== "string" || typeof item.isSubscribed !== "boolean") {
      throw new ChuteError("Chute answered with a malformed subscription.")
    }

    preferences[key] = item.isSubscribed
  }

  return preferences
}

// A client for the workspace's contacts. Each call makes one attempt and throws a `ChuteError`
// when it fails, so a settings page can show the failure and let the reader try again.
export function createChuteClient(options: ChuteOptions): ChuteClient {
  const request = createChuteRequest(options)

  async function call(method: string, email: string, path: string, body?: unknown) {
    // A value such as `..` would move the URL to another route, still carrying the key.
    if (!email.includes("@")) throw new ChuteError("The reader's email is not an address.")

    const response = await request(method, `contacts/${encodeURIComponent(email)}/${path}`, body)
    if (!response) throw new ChuteError("Chute did not answer.")

    if (!response.ok) {
      // Chute's error message is left out: it may quote the reader's address. Cancelling the body
      // frees the connection.
      await response.body?.cancel()
      if (response.status === 409) throw new ChuteResubscribeError()
      throw new ChuteError(`Chute answered ${response.status}.`, response.status)
    }

    return (await response.json().catch(() => undefined)) as unknown
  }

  return {
    async getPreferences(email) {
      return toPreferences(await call("GET", email, "subscriptions"))
    },

    async setPreference(email, topic, subscribed) {
      const status = subscribed ? "subscribed" : "unsubscribed"
      const body = { subscriptions: [{ topic, status }] }

      return toPreferences(await call("PATCH", email, "subscriptions", body))
    },

    async getPreferencesUrl(email) {
      const body = await call("POST", email, "preferences-url")

      if (!isRecord(body) || typeof body.url !== "string") {
        throw new ChuteError("Chute answered without a preferences link.")
      }

      return body.url
    },
  }
}
