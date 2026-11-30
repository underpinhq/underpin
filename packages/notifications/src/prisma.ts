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

// The methods the store calls on the model, such as `db.notificationPreference`. A generated
// Prisma delegate fits as is, so the package never imports `@prisma/client`.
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
  // The column that holds the reader's ID. Defaults to `userId`. The model's unique index must
  // be `@@unique([<field>, category, channel, scope])`.
  userField?: UserField
}

// The preference table over a Prisma model. `set` is an upsert on the unique index over the
// reader, category, channel and scope.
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
