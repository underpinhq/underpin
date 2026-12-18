import { isIP } from "node:net"
import {
  ADDRESS_REJECTED_CODE,
  type ChuteOptions,
  createChuteRequest,
  findRejectReason,
} from "./chute-transport.js"
import type { EmailRejectReason } from "./index.js"
import { isRecord } from "./internal.js"

// Each topic key maps to the reader's subscription choice.
export type ChutePreferences = Record<string, boolean>

export interface ChuteSubscribeInput {
  email: string
  firstName?: string | null
  lastName?: string | null
  // Use property keys defined in the workspace.
  properties?: Record<string, string | number | boolean | null>
  // Chute records the signup source only for new contacts.
  source?: string
  // Topic keys. Defaults to none.
  topics?: string[]
  // Chute records the IP address, user agent and page URL as evidence of consent.
  ipAddress?: string
  userAgent?: string
  pageUrl?: string
  // Defaults to `true`. Set `false` to subscribe immediately without confirmation.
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

// A null name clears it and a null property removes it. A field left out stays as it is.
export type ChuteUpsertContactInput = Pick<
  ChuteSubscribeInput,
  "email" | "firstName" | "lastName" | "properties" | "source"
>

export interface ChuteUpsertContactResult {
  contact: ChuteContact
  created: boolean
}

// Chute keeps no contact for a suppressed address. `messageId` identifies the confirmation
// email when Chute sends one.
export type ChuteSubscribeResult =
  | {
      result: "pending_confirmation" | "subscribed" | "already_subscribed"
      contact: ChuteContact
      messageId: string | null
    }
  | { result: "suppressed"; contact: null; messageId: null }

export interface ChuteClient {
  // Returns topic defaults for unknown addresses without creating a contact.
  getPreferences(email: string): Promise<ChutePreferences>
  // Returns all topic choices after the change.
  setPreference(email: string, topic: string, subscribed: boolean): Promise<ChutePreferences>
  // The reader's link never expires.
  getPreferencesUrl(email: string): Promise<string>
  // Chute checks the address before subscribing the reader.
  subscribe(input: ChuteSubscribeInput): Promise<ChuteSubscribeResult>
  // Creates or updates the contact by email and merges its properties. Records no consent
  // and never changes the contact's status.
  upsertContact(input: ChuteUpsertContactInput): Promise<ChuteUpsertContactResult>
  // Deletes consent and topic choices with the contact. Sent emails stay in the log.
  // Returns `false` if the contact was already absent.
  deleteContact(email: string): Promise<boolean>
}

// `status` is the HTTP status when available.
export class ChuteError extends Error {
  readonly status: number | undefined

  constructor(message: string, status?: number) {
    super(message)
    this.name = "ChuteError"
    this.status = status
  }
}

// After a complaint or global unsubscribe, only the reader can resubscribe on the preferences page.
export class ChuteResubscribeError extends ChuteError {
  constructor() {
    super("Only the reader can subscribe again, from the preferences page.", 409)
    this.name = "ChuteResubscribeError"
  }
}

// Retrying the same address will fail again. `reason` matches the transport's `rejectReason`.
export class ChuteAddressRejectedError extends ChuteError {
  readonly reason: EmailRejectReason

  constructor(reason: EmailRejectReason) {
    super("Chute refused the reader's address.", 422)
    this.name = "ChuteAddressRejectedError"
    this.reason = reason
  }
}

const MAX_NAME_LENGTH = 200
const MAX_USER_AGENT_LENGTH = 1000
const MAX_PAGE_URL_LENGTH = 2048

function toName(name: string | null | undefined) {
  return name?.trim().slice(0, MAX_NAME_LENGTH) || undefined
}

// Ignore forwarded lists. The visitor can supply the first entry in `x-forwarded-for`.
function toIpAddress(value: string | undefined) {
  const address = value?.trim()
  return address && isIP(address) ? address : undefined
}

function toPageUrl(value: string | undefined) {
  return value && value.length <= MAX_PAGE_URL_LENGTH && URL.canParse(value) ? value : undefined
}

// Trim or omit invalid optional fields because Chute would reject the entire signup.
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

// Only the contact ID and email are validated here.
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

function toUpsertResult(body: unknown): ChuteUpsertContactResult {
  if (isRecord(body) && isContact(body.contact) && typeof body.created === "boolean") {
    return { contact: body.contact, created: body.created }
  }

  throw new ChuteError("Chute answered without a contact.")
}

// Chute's error message may include the reader's address. Keep it out of exceptions.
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

// An inaccessible workspace also returns 404. Only "No contact" confirms the contact is absent.
const MISSING_CONTACT_MESSAGE = /^No contact "/

function isMissingContact(body: unknown) {
  return (
    isRecord(body) && typeof body.message === "string" && MISSING_CONTACT_MESSAGE.test(body.message)
  )
}

// Each contact request makes one attempt and throws `ChuteError` on failure.
export function createChuteClient(options: ChuteOptions): ChuteClient {
  const request = createChuteRequest(options)

  async function send(method: string, path: string, body?: unknown) {
    const response = await request(method, path, body)
    if (!response) throw new ChuteError("Chute did not answer.")
    if (!response.ok) throw await toError(response)

    return (await response.json().catch(() => undefined)) as unknown
  }

  function getContactPath(email: string) {
    // A path segment like `..` could send the key to another route.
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

    async upsertContact(input) {
      return toUpsertResult(await send("PUT", "contacts", input))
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
