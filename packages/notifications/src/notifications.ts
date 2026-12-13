import {
  assertPageOptions,
  renderUnsubscribePage,
  type UnsubscribePage,
  type UnsubscribePageOptions,
} from "./page.js"
import {
  assertSecret,
  assertUnsubscribeUrl,
  createUnsubscribeToken,
  type UnsubscribeTarget,
  verifyUnsubscribeToken,
  withToken,
} from "./unsubscribe.js"

export interface NotificationCategory<Id extends string = string> {
  id: Id
  label: string
  description: string
  // Applies when neither a scoped nor a global preference exists.
  defaultEnabled: boolean
  // Set to false to ignore preferences and keep the category on even if the default is off.
  unsubscribable: boolean
}

export interface NotificationRecipient {
  userId: string
  email: string
  name?: string
}

export interface NotificationLinks {
  // Only categories users can turn off get a signed one-click link.
  unsubscribeUrl?: string
  // Only the shared preferences page can receive the unsubscribe token.
  preferencesUrl?: string
}

export type NotificationStatus = "sent" | "skipped" | "duplicate" | "failed" | "retry"

export type NotificationDeliveryStatus = "pending" | "sending" | "sent" | "failed" | "skipped"

export interface NotificationOutcome {
  status: NotificationStatus
  error?: { code: string }
  // The email channel passes its delivery row through for compatibility with `EmailSendOutcome`.
  delivery?: { status: NotificationDeliveryStatus }
  // If a channel throws, `notify` returns the exception here with status `retry`.
  cause?: unknown
}

// Return `undefined` to omit the link.
export type PreferencesUrl = string | ((target: UnsubscribeTarget) => string | undefined)

export interface NotificationMessage<Content> {
  type: string
  category: string
  // `notify` prefixes the key with the channel ID, as in `email:no-traffic-site_1`.
  dedupeKey: string
  recipient: NotificationRecipient
  content: Content
  links: NotificationLinks
}

export interface NotificationSkip {
  type: string
  category: string
  // Includes the same channel prefix as a delivery.
  dedupeKey: string
  recipient: NotificationRecipient
  reason: string
}

export interface NotificationChannel<Content> {
  deliver(message: NotificationMessage<Content>): Promise<NotificationOutcome>
  // Record the skip so a retry can detect duplicates.
  skip(skip: NotificationSkip): Promise<NotificationOutcome>
}

export type NotificationChannels = Record<string, NotificationChannel<never>>

export type ChannelContent<Channel> =
  Channel extends NotificationChannel<infer Content> ? Content : never

export type NotificationContentBuilders<Props, Channels extends NotificationChannels> = {
  [Id in keyof Channels]?: (props: Props, links: NotificationLinks) => ChannelContent<Channels[Id]>
}

export interface NotificationType<
  Props,
  Channels extends NotificationChannels,
  CategoryId extends string,
> {
  id: string
  category: CategoryId
  channels: NotificationContentBuilders<Props, Channels>
}

export interface NotificationPreference {
  category: string
  channel: string
  // Use `""` for the global preference.
  scope: string
  enabled: boolean
}

// Use the Prisma or Chute store, or implement both methods.
export interface NotificationPreferenceStore {
  list(userId: string): Promise<NotificationPreference[]>
  // Upsert by user, category, channel and scope.
  set(userId: string, preference: NotificationPreference): Promise<void>
}

export interface UnsubscribeOptions {
  // At least 32 characters. Changing it invalidates every link already sent.
  secret: string
  // Serve `handleUnsubscribe` over HTTPS. HTTP works only on localhost, 127.0.0.1 and ::1.
  url: string
  // Shared redirect for GET requests. The token identifies the category to show.
  preferencesUrl?: string
  page?: UnsubscribePageOptions
}

export interface NotificationsOptions<
  Channels extends NotificationChannels,
  Categories extends readonly NotificationCategory[],
> {
  categories: Categories
  channels: Channels
  preferences: NotificationPreferenceStore
  unsubscribe: UnsubscribeOptions
  // Return true to skip every category on this channel with reason `undeliverable`.
  isUndeliverable?: (
    recipient: NotificationRecipient,
    channel: string,
  ) => boolean | Promise<boolean>
}

export interface NotifyInput<Props> {
  recipient: NotificationRecipient
  props: Props
  // Reuse the key on retries, e.g. `no-traffic-${site.id}-2026-11-29`.
  dedupeKey: string
  // A matching scope, such as a site ID, takes precedence over the global preference.
  scope?: string
  // Overrides the footer link without adding a token. Paths resolve against `unsubscribe.url`.
  // `handleUnsubscribe` still redirects to the shared page.
  preferencesUrl?: PreferencesUrl
}

export type NotifyResult<Channels extends NotificationChannels> = {
  [Id in keyof Channels]?: NotificationOutcome
}

export interface ResolvedPreference<CategoryId extends string> {
  category: NotificationCategory<CategoryId>
  channel: string
  enabled: boolean
  // True for mandatory categories and when no preference matches.
  isDefault: boolean
}

export interface PreferenceInput<CategoryId extends string> {
  category: CategoryId
  channel: string
  enabled: boolean
  scope?: string
}

export interface UnsubscribeAllOptions<Channels extends NotificationChannels> {
  // Defaults to every channel.
  channels?: readonly (keyof Channels & string)[]
}

export type UnsubscribeResult =
  | { status: "unsubscribed"; target: UnsubscribeTarget }
  | { status: "invalid" }

export interface Notifications<Channels extends NotificationChannels, CategoryId extends string> {
  // Annotate the builder's `props` to type `notify`.
  define<Props>(
    type: NotificationType<Props, Channels, CategoryId>,
  ): NotificationType<Props, Channels, CategoryId>
  // Checks preferences and returns one outcome per channel the type supports.
  notify<Props>(
    type: NotificationType<Props, Channels, CategoryId>,
    input: NotifyInput<Props>,
  ): Promise<NotifyResult<Channels>>
  // Resolves every category and channel, including defaults.
  getPreferences(
    userId: string,
    options?: { scope?: string },
  ): Promise<ResolvedPreference<CategoryId>[]>
  // Throws for an unknown category or channel, or if you disable a mandatory category.
  setPreference(userId: string, preference: PreferenceInput<CategoryId>): Promise<void>
  // Disables optional categories globally and in every saved scope.
  unsubscribeAll(userId: string, options?: UnsubscribeAllOptions<Channels>): Promise<void>
  // Disables only the category, channel and scope in the token.
  unsubscribe(token: string): Promise<UnsubscribeResult>
  // POST unsubscribes. GET and HEAD redirect to preferences or return a confirmation form.
  handleUnsubscribe(request: Request): Promise<Response>
  // Returns `undefined` for unknown channels, unknown categories and mandatory categories.
  verifyToken(token: string): UnsubscribeTarget | undefined
}

const DISABLED_REASON = "preference-disabled"

const UNDELIVERABLE_REASON = "undeliverable"

function findPreference(
  preferences: NotificationPreference[],
  category: string,
  channel: string,
  scope: string,
): NotificationPreference | undefined {
  return preferences.find(
    preference =>
      preference.category === category &&
      preference.channel === channel &&
      preference.scope === scope,
  )
}

function resolvePreference(
  preferences: NotificationPreference[],
  category: NotificationCategory,
  channel: string,
  scope: string,
): { enabled: boolean; isDefault: boolean } {
  if (!category.unsubscribable) {
    return { enabled: true, isDefault: true }
  }

  const preference =
    (scope ? findPreference(preferences, category.id, channel, scope) : undefined) ??
    findPreference(preferences, category.id, channel, "")

  if (!preference) {
    return { enabled: category.defaultEnabled, isDefault: true }
  }

  return { enabled: preference.enabled, isDefault: false }
}

function getPageResponse(
  page: UnsubscribePage,
  options: UnsubscribePageOptions | undefined,
  status: number,
): Response {
  return new Response(renderUnsubscribePage(page, options), {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  })
}

export function createNotifications<
  Channels extends NotificationChannels,
  const Categories extends readonly NotificationCategory[],
>({
  categories,
  channels,
  preferences,
  unsubscribe: { secret, url, preferencesUrl, page },
  isUndeliverable,
}: NotificationsOptions<Channels, Categories>): Notifications<Channels, Categories[number]["id"]> {
  type CategoryId = Categories[number]["id"]

  assertSecret(secret)
  assertUnsubscribeUrl(url)
  assertPageOptions(page ?? {})

  function findCategory(id: string): NotificationCategory | undefined {
    return categories.find(category => category.id === id)
  }

  function getCategory(id: string): NotificationCategory {
    const category = findCategory(id)

    if (!category) {
      throw new Error(`Unknown notification category "${id}".`)
    }

    return category
  }

  function getChannel(id: string): NotificationChannel<unknown> {
    const channel = channels[id]

    if (!channel) {
      throw new Error(`Unknown notification channel "${id}".`)
    }

    // Each channel receives only its own builder's output.
    return channel as NotificationChannel<unknown>
  }

  let hasWarnedOfPageUrl = false

  // Throwing for a bad footer link would retry the same invalid URL.
  function resolvePageUrl(pageUrl: string): string | undefined {
    try {
      return new URL(pageUrl, url).toString()
    } catch {
      if (!hasWarnedOfPageUrl) {
        hasWarnedOfPageUrl = true
        console.warn("A notification preferencesUrl is not a valid URL, so its link is left out.")
      }
    }
  }

  // Keep permanent tokens that identify readers out of per-call URLs.
  function getCallPageUrl(
    callPreferencesUrl: PreferencesUrl,
    target: UnsubscribeTarget,
  ): string | undefined {
    const pageUrl =
      typeof callPreferencesUrl === "function" ? callPreferencesUrl(target) : callPreferencesUrl

    return pageUrl ? resolvePageUrl(pageUrl) : undefined
  }

  function getSharedPageUrl(token: string | undefined): string | undefined {
    if (!preferencesUrl || !token) {
      return preferencesUrl
    }

    return withToken(preferencesUrl, token)
  }

  function getLinks(
    category: NotificationCategory,
    target: UnsubscribeTarget,
    callPreferencesUrl: PreferencesUrl | undefined,
  ): NotificationLinks {
    const token = category.unsubscribable ? createUnsubscribeToken(secret, target) : undefined
    const pageUrl = callPreferencesUrl
      ? getCallPageUrl(callPreferencesUrl, target)
      : getSharedPageUrl(token)

    return {
      ...(token && { unsubscribeUrl: withToken(url, token) }),
      ...(pageUrl && { preferencesUrl: pageUrl }),
    }
  }

  function define<Props>(
    type: NotificationType<Props, Channels, CategoryId>,
  ): NotificationType<Props, Channels, CategoryId> {
    getCategory(type.category)
    Object.keys(type.channels).forEach(getChannel)

    return type
  }

  async function notify<Props>(
    type: NotificationType<Props, Channels, CategoryId>,
    {
      recipient,
      props,
      dedupeKey,
      scope = "",
      preferencesUrl: callPreferencesUrl,
    }: NotifyInput<Props>,
  ): Promise<NotifyResult<Channels>> {
    const category = getCategory(type.category)
    const rows = category.unsubscribable ? await preferences.list(recipient.userId) : []
    const builders: [string, unknown][] = Object.entries(type.channels)

    // Keep the other outcomes even if one channel throws.
    const settled = await Promise.allSettled(
      builders.map(async ([channelId, build]) => {
        const channel = getChannel(channelId)
        const { enabled } = resolvePreference(rows, category, channelId, scope)
        const base = {
          type: type.id,
          category: category.id,
          dedupeKey: `${channelId}:${dedupeKey}`,
          recipient,
        }

        if (await isUndeliverable?.(recipient, channelId)) {
          return await channel.skip({ ...base, reason: UNDELIVERABLE_REASON })
        }

        if (!enabled) {
          return await channel.skip({ ...base, reason: DISABLED_REASON })
        }

        const target = {
          userId: recipient.userId,
          category: category.id,
          channel: channelId,
          scope,
        }
        const links = getLinks(category, target, callPreferencesUrl)
        const content = (build as (props: Props, links: NotificationLinks) => unknown)(props, links)

        return await channel.deliver({ ...base, content, links })
      }),
    )

    const outcomes = settled.map((result, index): [string, NotificationOutcome] => [
      builders[index]?.[0] ?? "",
      result.status === "fulfilled"
        ? result.value
        : { status: "retry", error: { code: "channel-error" }, cause: result.reason },
    ])

    return Object.fromEntries(outcomes) as NotifyResult<Channels>
  }

  async function getPreferences(
    userId: string,
    { scope = "" }: { scope?: string } = {},
  ): Promise<ResolvedPreference<CategoryId>[]> {
    const rows = await preferences.list(userId)

    return categories.flatMap(category =>
      Object.keys(channels).map(channel => ({
        category,
        channel,
        ...resolvePreference(rows, category, channel, scope),
      })),
    )
  }

  async function setPreference(
    userId: string,
    { category: categoryId, channel, enabled, scope = "" }: PreferenceInput<CategoryId>,
  ): Promise<void> {
    const category = getCategory(categoryId)
    getChannel(channel)

    if (!enabled && !category.unsubscribable) {
      throw new Error(`The "${categoryId}" notifications cannot be turned off.`)
    }

    await preferences.set(userId, { category: categoryId, channel, scope, enabled })
  }

  async function unsubscribeAll(
    userId: string,
    { channels: channelIds = Object.keys(channels) }: UnsubscribeAllOptions<Channels> = {},
  ): Promise<void> {
    channelIds.forEach(getChannel)

    const rows = await preferences.list(userId)
    const scopes = new Set(["", ...rows.map(row => row.scope)])
    const optional = categories.filter(category => category.unsubscribable)

    // A global opt-out alone would leave scoped opt-ins active.
    for (const category of optional) {
      for (const channel of channelIds) {
        for (const scope of scopes) {
          await preferences.set(userId, { category: category.id, channel, scope, enabled: false })
        }
      }
    }
  }

  function verifyToken(token: string): UnsubscribeTarget | undefined {
    const target = verifyUnsubscribeToken(secret, token)
    const category = target && findCategory(target.category)

    if (!target || !category?.unsubscribable || !channels[target.channel]) {
      return
    }

    return target
  }

  async function unsubscribe(token: string): Promise<UnsubscribeResult> {
    const target = verifyToken(token)

    if (!target) {
      return { status: "invalid" }
    }

    const { userId, ...preference } = target
    await preferences.set(userId, { ...preference, enabled: false })

    return { status: "unsubscribed", target }
  }

  async function handleUnsubscribe(request: Request): Promise<Response> {
    const token = new URL(request.url).searchParams.get("token") ?? ""

    // Link scanners follow URLs automatically, so only POST can unsubscribe (RFC 8058).
    if (request.method === "GET" || request.method === "HEAD") {
      if (preferencesUrl) {
        return Response.redirect(withToken(preferencesUrl, token), 303)
      }

      const target = verifyToken(token)

      if (!target) {
        return getPageResponse({ kind: "invalid" }, page, 400)
      }

      // A proxy may expose an internal request URL whose redirect turns POST into GET.
      const confirm = {
        kind: "confirm" as const,
        label: getCategory(target.category).label,
        actionUrl: withToken(url, token),
      }

      return getPageResponse(confirm, page, 200)
    }

    if (request.method !== "POST") {
      return new Response("Method not allowed.", {
        status: 405,
        headers: { Allow: "GET, HEAD, POST" },
      })
    }

    const result = await unsubscribe(token)

    if (result.status === "invalid") {
      return getPageResponse({ kind: "invalid" }, page, 400)
    }

    const unsubscribed = {
      kind: "unsubscribed" as const,
      label: getCategory(result.target.category).label,
      ...(preferencesUrl && { preferencesUrl: withToken(preferencesUrl, token) }),
    }

    return getPageResponse(unsubscribed, page, 200)
  }

  return {
    define,
    notify,
    getPreferences,
    setPreference,
    unsubscribeAll,
    unsubscribe,
    handleUnsubscribe,
    verifyToken,
  }
}
