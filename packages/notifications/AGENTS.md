# @underpin/notifications

Notification categories, preferences and one-click unsubscribe. Repo-wide rules (checks, changesets, releasing) are in the root `AGENTS.md`.

- **The package stays channel-agnostic.** `createNotifications` knows only the `NotificationChannel` interface. Email-specific code lives in `src/email.ts`, and a new channel gets its own file.
- **Unsubscribing never happens on GET.** RFC 8058 forbids it, because link scanners follow links. On GET, `handleUnsubscribe` redirects to the preferences page or shows a form that confirms with a POST.
- **The token format is public.** Links in sent emails never expire, so a change to `src/unsubscribe.ts` must still verify every token already sent. Add a new version number instead of changing version 1.
- **`@underpin/email` is a peer dependency, imported for types only.** Tests use it through the workspace devDependency. A runtime import would make every app install the AWS SDK twice.
- **Every export carries an explicit type.** `isolatedDeclarations` is on.
- **Keep comments specific.** Explain which preference wins, where tokens go and when to retry a send. Skip details the types already show.
