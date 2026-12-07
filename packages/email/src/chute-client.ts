import { isIP } from "node:net"
import {
  ADDRESS_REJECTED_CODE,
  type ChuteOptions,
  createChuteRequest,
  findRejectReason,
} from "./chute-transport.js"
import type { EmailRejectReason } from "./index.js"
import { isRecord } from "./internal.js"

// Whether the reader gets each topic's emails, keyed by topic key.
export type ChutePreferences = Record<string, boolean>

export interface ChuteSubscribeInput {
  email: string
  firstName?: string | null
  lastName?: string | null
  // Values keyed by a property the workspace defines.
  properties?: Record<string, string | number | boolean | null>
  // Where the signup came from, such as `footer`. Kept only when Chute creates the contact.
  source?: string
  // The topic keys to subscribe the reader to. Defaults to none.
  topics?: string[]
  // The reader's IP address, user agent and the page of the form, kept with the consent.
  ipAddress?: string
  userAgent?: string
  pageUrl?: string
  // Whether Chute sends a confirmation email first. Defaults to `true`. With `false`, Chute
  // subscribes the reader at once.
  doubleOptIn?: boolean
}

export interface ChuteContact {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  status: "pending" | "active" | "unsubscribed" | "bounced" | "complained"
  properties: Record<string, string | number | boolean>
  source: string | null
  lastClickedAt: string | null
  createdAt: string
  updatedAt: string
  workspaceId: string
}

// `pending_confirmation`: Chute sent the confirmation email. `subscribed`: the reader is in, with
// no confirmation. `already_subscribed`: nothing changed. `suppressed`: Chute never emails the
// address, so it keeps no contact for it. `messageId` is the confirmation email, when Chute sent
// one.
export type ChuteSubscribeResult =
  | {
      result: "pending_confirmation" | "subscribed" | "already_subscribed"
      contact: ChuteContact
      messageId: string | null
    }
  | { result: "suppressed"; contact: null; messageId: null }

export interface ChuteClient {
  // Reads the reader's choice for every topic. A reader Chute has no contact for gets each
  // topic's default, and no contact is created.
  getPreferences(email: string): Promise<ChutePreferences>
  // Turns one topic on or off and resolves every topic's choice after the change.
  setPreference(email: string, topic: string, subscribed: boolean): Promise<ChutePreferences>
  // The reader's link to Chute's preferences page. It never expires.
  getPreferencesUrl(email: string): Promise<string>
  // Signs the reader up to the given topics, after Chute's address checks.
  subscribe(input: ChuteSubscribeInput): Promise<ChuteSubscribeResult>
  // Deletes the reader's contact with its consent and topic choices. Resolves `false` when Chute
  // has no contact for the address. The emails sent to it stay in Chute's log.
  deleteContact(email: string): Promise<boolean>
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

// Chute refused the address: `reason` says why, as for a send the transport resolves
// `address-rejected`. Chute refuses the same address every time.
export class ChuteAddressRejectedError extends ChuteError {
  readonly reason: EmailRejectReason

  constructor(reason: EmailRejectReason) {
    super("Chute refused the reader's address.", 422)
    this.name = "ChuteAddressRejectedError"
    this.reason = reason
  }
}

// Chute's limits on the consent evidence. A value over them makes Chute refuse the signup.
const MAX_NAME_LENGTH = 200
const MAX_USER_AGENT_LENGTH = 1000
const MAX_PAGE_URL_LENGTH = 2048

function toName(name: string | null | undefined) {
  return name?.trim().slice(0, MAX_NAME_LENGTH) || undefined
}

// One address, or `undefined`. A list such as raw `x-forwarded-for` is left out rather than read,
// because its first entry is whatever the visitor sent.
function toIpAddress(value: string | undefined) {
  const address = value?.trim()
  return address && isIP(address) ? address : undefined
}

function toPageUrl(value: string | undefined) {
  return value && value.length <= MAX_PAGE_URL_LENGTH && URL.canParse(value) ? value : undefined
}

// Chute refuses the whole signup for one bad piece of evidence, and every piece is optional, so
// a bad value is cut or left out instead.
function toSubscribeBody(input: ChuteSubscribeInput): ChuteSubscribeInput {
  return {
    ...input,
    firstName: toName(input.firstName),
    lastName: toName(input.lastName),
    ipAddress: toIpAddress(input.ipAddress),
    userAgent: input.userAgent?.slice(0, MAX_USER_AGENT_LENGTH),
    pageUrl: toPageUrl(input.pageUrl),
  }
}

const SUBSCRIBED_RESULTS = ["pending_confirmation", "subscribed", "already_subscribed"] as const

// Checks the fields a caller relies on. The rest of the contact passes through as Chute sent it.
function isContact(value: unknown): value is ChuteContact {
  return isRecord(value) && typeof value.id === "string" && typeof value.email === "string"
}

function toSubscribeResult(body: unknown): ChuteSubscribeResult {
  if (isRecord(body) && (typeof body.messageId === "string" || body.messageId === null)) {
    const { contact, messageId } = body
    const result = SUBSCRIBED_RESULTS.find(value => value === body.result)

    if (body.result === "suppressed" && contact === null && messageId === null) {
      return { result: "suppressed", contact, messageId }
    }

    if (result && isContact(contact)) return { result, contact, messageId }
  }

  throw new ChuteError("Chute answered without a subscribe result.")
}

// Maps a refusal to an error. Chute's error message is left out: it may quote the reader's
// address. A 422 `ADDRESS_REJECTED` maps the same way for every call, though only `subscribe`
// gets one today.
async function toError(response: Response): Promise<ChuteError> {
  if (response.status === 422) {
    const body: unknown = await response.json().catch(() => undefined)

    if (isRecord(body) && body.code === ADDRESS_REJECTED_CODE) {
      return new ChuteAddressRejectedError(
        findRejectReason(isRecord(body.data) ? body.data.reason : undefined),
      )
    }
  } else {
    // Cancelling the body frees the connection.
    await response.body?.cancel()
  }

  if (response.status === 409) return new ChuteResubscribeError()
  return new ChuteError(`Chute answered ${response.status}.`, response.status)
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

// Chute answers 404 both for an address with no contact and for a workspace the key cannot reach.
// Only the first leaves nothing to delete, so any other 404 throws: a change to Chute's wording
// then fails loudly instead of reading as a deleted contact.
const MISSING_CONTACT_MESSAGE = /^No contact "/

function isMissingContact(body: unknown) {
  return (
    isRecord(body) && typeof body.message === "string" && MISSING_CONTACT_MESSAGE.test(body.message)
  )
}

// A client for the workspace's contacts. Each call makes one attempt and throws a `ChuteError`
// when it fails, so a settings page can show the failure and let the reader try again.
export function createChuteClient(options: ChuteOptions): ChuteClient {
  const request = createChuteRequest(options)

  async function send(method: string, path: string, body?: unknown) {
    const response = await request(method, path, body)
    if (!response) throw new ChuteError("Chute did not answer.")
    if (!response.ok) throw await toError(response)

    return (await response.json().catch(() => undefined)) as unknown
  }

  function getContactPath(email: string) {
    // A value such as `..` would move the URL to another route, still carrying the key.
    if (!email.includes("@")) throw new ChuteError("The reader's email is not an address.")

    return `contacts/${encodeURIComponent(email)}`
  }

  async function call(method: string, email: string, path: string, body?: unknown) {
    return send(method, `${getContactPath(email)}/${path}`, body)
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

    async subscribe(input) {
      return toSubscribeResult(await send("POST", "contacts/subscribe", toSubscribeBody(input)))
    },

    async deleteContact(email) {
      const response = await request("DELETE", getContactPath(email))
      if (!response) throw new ChuteError("Chute did not answer.")

      if (response.status === 404) {
        const body: unknown = await response.json().catch(() => undefined)
        if (isMissingContact(body)) return false
        throw new ChuteError("Chute answered 404.", 404)
      }
      if (!response.ok) throw await toError(response)

      await response.body?.cancel()
      return true
    },
  }
}
