import { beforeEach, describe, expect, it } from "bun:test"
import { createChuteClient } from "@underpin/email/chute"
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

  const client: ChutePreferenceClient = {
    async getPreferences(email) {
      calls.push(["get", email])
      return { ...topics }
    },
    async setPreference(email, topic, subscribed) {
      calls.push(["set", email, topic, subscribed])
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
    function createTestNotifications() {
      return createNotifications({
        categories,
        channels: {
          email: {
            deliver: async () => ({ status: "sent" }),
            skip: async () => ({ status: "skipped" }),
          },
        },
        preferences: store,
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
  })
})
