import { beforeEach, describe, expect, it } from "bun:test"
import { ChuteError, ChuteResubscribeError, createChuteClient } from "@underpin/email/chute"
import {
  type ChutePreferenceClient,
  createChutePreferenceStore,
  createNotifications,
  createUnsubscribeToken,
} from "~/index"

const secret = "test-secret-with-at-least-32-characters"

const emails: Record<string, string> = { user_1: "reader@example.net" }

const categories = [
  {
    id: "weekly-report",
    label: "Weekly report",
    description: "A summary of the week.",
    defaultEnabled: true,
    unsubscribable: true,
  },
  {
    id: "product-updates",
    label: "Product updates",
    description: "News about the product.",
    defaultEnabled: false,
    unsubscribable: true,
  },
] as const

describe("createChutePreferenceStore", () => {
  let topics: Record<string, boolean>
  let calls: unknown[][]
  let failure: Error | undefined

  const client: ChutePreferenceClient = {
    async getPreferences(email) {
      calls.push(["get", email])
      if (failure) throw failure
      return { ...topics }
    },
    async setPreference(email, topic, subscribed) {
      calls.push(["set", email, topic, subscribed])
      if (failure) throw failure
      topics[topic] = subscribed
      return { ...topics }
    },
  }

  const store = createChutePreferenceStore(client, {
    getEmail: async userId => emails[userId] ?? "",
  })

  beforeEach(() => {
    topics = { "weekly-report": true, "product-updates": false }
    calls = []
    failure = undefined
  })

  it("lists each topic as the email preference for every scope", async () => {
    expect(await store.list("user_1")).toEqual([
      { category: "weekly-report", channel: "email", scope: "", enabled: true },
      { category: "product-updates", channel: "email", scope: "", enabled: false },
    ])
    expect(calls).toEqual([["get", "reader@example.net"]])
  })

  it("sets the topic with the category's key for the reader's email", async () => {
    await store.set("user_1", {
      category: "product-updates",
      channel: "email",
      scope: "",
      enabled: true,
    })

    expect(calls).toEqual([["set", "reader@example.net", "product-updates", true]])
  })

  it("refuses a preference on another channel or in a scope, before any call", async () => {
    const preference = { category: "weekly-report", channel: "email", scope: "", enabled: false }

    await expect(store.set("user_1", { ...preference, channel: "push" })).rejects.toThrow(
      "Chute stores one email choice per category, with no scope.",
    )
    await expect(store.set("user_1", { ...preference, scope: "site_1" })).rejects.toThrow(
      "Chute stores one email choice per category, with no scope.",
    )
    expect(calls).toEqual([])
  })

  it("fits the client from @underpin/email/chute", () => {
    const chute = createChuteClient({
      url: "http://localhost:1",
      apiKey: "chute_test_key",
      workspace: "example",
    })

    expect(createChutePreferenceStore(chute, { getEmail: () => "reader@example.net" })).toEqual({
      list: expect.any(Function),
      set: expect.any(Function),
    })
  })

  describe("with createNotifications", () => {
    function createTestNotifications(preferences = store) {
      return createNotifications({
        categories,
        channels: {
          email: {
            deliver: async () => ({ status: "sent" }),
            skip: async () => ({ status: "skipped" }),
          },
        },
        preferences,
        unsubscribe: { secret, url: "https://app.example.com/api/unsubscribe" },
      })
    }

    it("reads and writes the settings page's toggles in Chute", async () => {
      const notifications = createTestNotifications()

      await notifications.setPreference("user_1", {
        category: "weekly-report",
        channel: "email",
        enabled: false,
      })
      const preferences = await notifications.getPreferences("user_1")

      expect(preferences.map(({ category, enabled }) => [category.id, enabled])).toEqual([
        ["weekly-report", false],
        ["product-updates", false],
      ])
    })

    it("unsubscribes in Chute from a link sent before the switch", async () => {
      const notifications = createTestNotifications()
      const target = { userId: "user_1", category: "weekly-report", channel: "email", scope: "" }

      const result = await notifications.unsubscribe(createUnsubscribeToken(secret, target))

      expect(result).toEqual({ status: "unsubscribed", target })
      expect(topics["weekly-report"]).toBe(false)
    })

    it("turns off every topic in Chute on unsubscribeAll", async () => {
      topics = { "weekly-report": true, "product-updates": true }

      await createTestNotifications().unsubscribeAll("user_1")

      expect(topics).toEqual({ "weekly-report": false, "product-updates": false })
    })

    it("throws from notify and getPreferences when Chute fails, so the job retries", async () => {
      const notifications = createTestNotifications()
      const type = notifications.define({
        id: "weekly",
        category: "weekly-report",
        channels: { email: () => ({}) as never },
      })
      failure = new ChuteError("Chute did not answer.")

      const recipient = { userId: "user_1", email: "reader@example.net" }

      await expect(
        notifications.notify(type, { recipient, props: {}, dedupeKey: "weekly-1" }),
      ).rejects.toBe(failure)
      await expect(notifications.getPreferences("user_1")).rejects.toBe(failure)
    })

    it("passes a ChuteResubscribeError through setPreference", async () => {
      failure = new ChuteResubscribeError()

      await expect(
        createTestNotifications().setPreference("user_1", {
          category: "weekly-report",
          channel: "email",
          enabled: true,
        }),
      ).rejects.toBeInstanceOf(ChuteResubscribeError)
    })

    it("throws when getEmail fails, before any Chute call", async () => {
      const lookupFailure = new Error("No such user.")
      const failingStore = createChutePreferenceStore(client, {
        getEmail: async () => {
          throw lookupFailure
        },
      })

      await expect(createTestNotifications(failingStore).getPreferences("user_1")).rejects.toBe(
        lookupFailure,
      )
      expect(calls).toEqual([])
    })
  })
})
