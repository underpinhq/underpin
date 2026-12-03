export { createEmailChannel } from "./email.js"
export type {
  EmailChannelMessage,
  EmailChannelOptions,
  EmailContent,
  EmailSender,
} from "./email.js"

export { createChutePreferenceStore } from "./chute.js"
export type { ChutePreferenceClient, ChutePreferenceStoreOptions } from "./chute.js"

export { createNotifications } from "./notifications.js"
export type {
  ChannelContent,
  NotificationCategory,
  NotificationChannel,
  NotificationChannels,
  NotificationDeliveryStatus,
  NotificationContentBuilders,
  NotificationLinks,
  NotificationMessage,
  NotificationOutcome,
  NotificationPreference,
  NotificationPreferenceStore,
  NotificationRecipient,
  Notifications,
  NotificationsOptions,
  NotificationSkip,
  NotificationStatus,
  NotificationType,
  NotifyInput,
  NotifyResult,
  PreferencesUrl,
  PreferenceInput,
  ResolvedPreference,
  UnsubscribeAllOptions,
  UnsubscribeOptions,
  UnsubscribeResult,
} from "./notifications.js"

export {
  createUnsubscribeToken,
  getUnsubscribeHeaders,
  verifyUnsubscribeToken,
} from "./unsubscribe.js"
export type { UnsubscribeTarget } from "./unsubscribe.js"

export { renderUnsubscribePage } from "./page.js"
export type { UnsubscribePage, UnsubscribePageOptions, UnsubscribePageText } from "./page.js"
