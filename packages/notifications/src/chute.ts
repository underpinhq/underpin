import type { NotificationPreferenceStore } from "./notifications.js"

// Pass the client from `createChute` or `createChuteClient` in `@underpin/email/chute`.
export interface ChutePreferenceClient {
  getPreferences(email: string): Promise<Record<string, boolean>>
  setPreference(email: string, topic: string, subscribed: boolean): Promise<unknown>
}

export interface ChutePreferenceStoreOptions {
  // Chute identifies contacts by email.
  getEmail(userId: string): string | Promise<string>
}

const CHANNEL = "email"

// Category IDs must match Chute topic keys. `set` accepts only unscoped email preferences.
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
