import type { NotificationPreferenceStore } from "./notifications.js"

// The client calls the store makes. The client from `createChute` or `createChuteClient` in
// `@underpin/email/chute` fits as is.
export interface ChutePreferenceClient {
  getPreferences(email: string): Promise<Record<string, boolean>>
  setPreference(email: string, topic: string, subscribed: boolean): Promise<unknown>
}

export interface ChutePreferenceStoreOptions {
  // The reader's email address, which Chute keys its contacts by.
  getEmail(userId: string): string | Promise<string>
}

const CHANNEL = "email"

// The preferences over a Chute workspace, where each category is a topic with the same key.
// Chute holds one email choice per topic, so `set` refuses another channel or a scope.
export function createChutePreferenceStore(
  client: ChutePreferenceClient,
  { getEmail }: ChutePreferenceStoreOptions,
): NotificationPreferenceStore {
  return {
    async list(userId) {
      const preferences = await client.getPreferences(await getEmail(userId))

      return Object.entries(preferences).map(([category, enabled]) => ({
        category,
        channel: CHANNEL,
        scope: "",
        enabled,
      }))
    },

    async set(userId, { category, channel, scope, enabled }) {
      if (channel !== CHANNEL || scope !== "") {
        throw new Error("Chute stores one email choice per category, with no scope.")
      }

      await client.setPreference(await getEmail(userId), category, enabled)
    },
  }
}
