import type { NotificationPreference, NotificationPreferenceStore } from "./notifications.js"

type PreferenceOwner<UserField extends string> = { [Field in UserField]: string }

type PreferenceKey<UserField extends string> = PreferenceOwner<UserField> & {
  category: string
  channel: string
  scope: string
}

type PreferenceUniqueWhere<UserField extends string> = {
  [Field in `${UserField}_category_channel_scope`]: PreferenceKey<UserField>
}

// Accept a generated delegate without importing `@prisma/client`.
export interface PrismaNotificationPreferenceDelegate<UserField extends string = "userId"> {
  findMany(args: {
    where: PreferenceOwner<UserField>
    select: { category: true; channel: true; scope: true; enabled: true }
  }): PromiseLike<NotificationPreference[]>
  upsert(args: {
    where: PreferenceUniqueWhere<UserField>
    create: PreferenceKey<UserField> & { enabled: boolean }
    update: { enabled: boolean }
  }): PromiseLike<unknown>
}

export interface PrismaNotificationPreferenceStoreOptions<UserField extends string> {
  // Defaults to `userId`. Define `@@unique([<field>, category, channel, scope])` on the model.
  userField?: UserField
}

// Pass the model delegate, e.g. `db.notificationPreference`. The store upserts each preference.
export function createPrismaNotificationPreferenceStore<UserField extends string = "userId">(
  delegate: PrismaNotificationPreferenceDelegate<NoInfer<UserField>>,
  { userField = "userId" as UserField }: PrismaNotificationPreferenceStoreOptions<UserField> = {},
): NotificationPreferenceStore {
  function getOwner(userId: string): PreferenceOwner<UserField> {
    return { [userField]: userId } as PreferenceOwner<UserField>
  }

  return {
    async list(userId) {
      return await delegate.findMany({
        where: getOwner(userId),
        select: { category: true, channel: true, scope: true, enabled: true },
      })
    },

    async set(userId, { category, channel, scope, enabled }) {
      const key = { ...getOwner(userId), category, channel, scope }
      const where = { [`${userField}_category_channel_scope`]: key }

      await delegate.upsert({
        where: where as PreferenceUniqueWhere<UserField>,
        create: { ...key, enabled },
        update: { enabled },
      })
    },
  }
}
