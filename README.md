<img src="assets/logo/icon.svg" alt="" width="64" height="64">

# Underpin

The source of the `@underpin` npm packages, shared by the products built on them.

| Package | Description |
| --- | --- |
| [`@underpin/ui`](packages/ui) | React components on Base UI and Tailwind CSS v4 ([npm](https://www.npmjs.com/package/@underpin/ui)) |
| [`@underpin/utils`](packages/utils) | A lightweight set of TypeScript utilities |
| [`@underpin/analytics`](packages/analytics) | Server-side user-agent parsing, bot detection, client IP and geo lookup |
| [`@underpin/analytics-react`](packages/analytics-react) | React icons for analytics values: browser logos, OS marks, device glyphs, flags and favicons |
| [`@underpin/fetch`](packages/fetch) | A server-side download that refuses private addresses, redirects included |
| [`@underpin/favicon`](packages/favicon) | A server-side favicon lookup: the site's own icon, Google's service or logo.dev |
| [`@underpin/email`](packages/email) | A server-side Amazon SES transport for rendered email |
| [`@underpin/notifications`](packages/notifications) | Notification categories, per-channel preferences and one-click unsubscribe |
| [`@underpin/orpc`](packages/orpc) | The API and MCP naming convention, and a test that checks oRPC routers against it |
| [`@underpin/idempotency`](packages/idempotency) | Save a write and its response together so callers can retry safely |
| [`@underpin/checks`](packages/checks) | A CLI for repository checks: comments, Intl, colours, hosts, radii, get/find names and runtime imports |
| [`@underpin/config`](packages/config) | Shared lint, format, commit, Knip and TypeScript configs, and the `underpin` release CLI and workflows ([npm](https://www.npmjs.com/package/@underpin/config)) |

## The name

To underpin something is to support it from below. These packages sit under every product built on them: the UI, the utilities, the analytics, and the lint and release configs. The logo shows the same idea, with two posts pinned into the base that holds them up.

## Contributing

Every package is developed in this repository.

```bash
bun install
bun run check-types
bun run test
bun run build
```

## Releases

Each version is published to npm from this repository's GitHub Actions with [npm trusted publishing](https://docs.npmjs.com/trusted-publishers), so every release carries a [provenance attestation](https://docs.npmjs.com/generating-provenance-statements) that links it to the commit and the workflow run that built it.

## License

MIT
