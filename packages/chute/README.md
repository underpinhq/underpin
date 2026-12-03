# @underpin/chute

A client for a reader's notification choices in Chute. Chute stores each reader's choice per topic, so an app's settings page reads and writes its toggles here instead of in its own table.

```bash
bun add @underpin/chute
```

Server-only: it runs on Node.js 22.12 or later, or Bun, and keeps the API key on the server.

## Usage

```ts
import { createChuteClient } from "@underpin/chute"
// The app's validated environment, where both values are strings.
import { env } from "~/env"

const chute = createChuteClient({
  url: env.CHUTE_URL,
  apiKey: env.CHUTE_API_KEY,
  workspace: "example",
})

const preferences = await chute.getPreferences(user.email)
// { "weekly-report": true, "product-updates": false }

await chute.setPreference(user.email, "weekly-report", false)

const link = await chute.getPreferencesUrl(user.email)
```

The API key needs the `contacts` scope. `workspace` is the workspace's id or slug. `timeoutMs` sets how long one call waits, 5 seconds by default.

- **`getPreferences(email)`** resolves whether the reader gets each topic's emails, keyed by topic key. A reader Chute has no contact for gets each topic's default, and the read creates no contact.
- **`setPreference(email, topic, subscribed)`** turns one topic on or off and resolves every topic's choice after the change, so the page can render from the answer.
- **`getPreferencesUrl(email)`** resolves the reader's link to Chute's preferences page. The link never expires, and the same reader always gets the same link.

Each topic key matches the app's notification category. A reader who unsubscribed from an email link sees the toggle off and can turn it back on in the app.

## Errors

Each call makes one attempt. A failure throws, so a settings page can show it and let the reader try again.

| Error | When |
| --- | --- |
| `ChuteResubscribeError` | The reader complained or unsubscribed from everything. Only the reader can subscribe again, from the preferences page, so show the link from `getPreferencesUrl`. |
| `ChuteError` | Anything else: a timeout, a network error, a refused key, an unknown topic, a workspace without a public domain, a server error or an answer without the expected shape. `status` holds the HTTP status when Chute answered. |

`ChuteResubscribeError` extends `ChuteError`. Neither message quotes Chute's own, which may contain the reader's address.
