# @underpin/utils

## 3.8.4

### Patch Changes

- `getInitials` skips punctuation and math symbols at the start of a word, so "Tangent (tangent.place)" gives "TT" instead of "T(" and "Acme & Co" gives "AC" instead of "A&". A name of three or more characters with nothing but punctuation now gives an empty string. ([819f6e8](https://github.com/underpinhq/underpin/commit/819f6e89cf068ca274aca17a0266a8e4805e739d))

## 3.8.3

### Patch Changes

- Shorten the documentation in editor tooltips and clarify how helpers handle duplicate keys, retry limits and trusted proxies. The public types and runtime behavior stay the same. ([ca26c41](https://github.com/underpinhq/underpin/commit/ca26c41ead8b685dd7fd58730792733ad931e371))

## 3.8.2

### Patch Changes

- `getInitials` counts by code point, so an emoji or another character outside the Basic Multilingual Plane stays whole instead of splitting into half a surrogate pair. It also splits words on any whitespace, not only single spaces. ([de5fc14](https://github.com/underpinhq/underpin/commit/de5fc145c397e1d131a78218e3065494efd615ed))

## 3.8.1

### Patch Changes

- `getInitials` now applies `limit` to values of two characters or fewer. Before, `getInitials("JD", 1)` returned `"JD"`. It now returns `"J"`. ([6e80d67](https://github.com/underpinhq/underpin/commit/6e80d670f1d37003b412cf04432e649fa06657e3))

## 3.8.0

### Minor Changes

- Add `pluralize` and `formatCount` to the `format` module. `pluralize(count, one, other?)` returns the right form of an English word for a count, such as `pluralize(n, "ad was", "ads were")`. `formatCount(count, one, other?)` adds the count formatted with `formatNumber`, as in "1,204 ads" and "1 ad". Both use English plural rules whatever the reader's locale, so "1.5 ads" stays plural. The plural form defaults to the singular plus "s". ([cb87faf](https://github.com/underpinhq/underpin/commit/cb87fafdf32531b79f7f01bf53dbe7642956993e))

## 3.7.0

### Minor Changes

- Add `escapeXml`, which escapes `&`, `<`, `>`, `"` and `'` as XML entities. Use it for any text you write into XML or HTML by hand, such as the URLs in a sitemap. ([8b7dd19](https://github.com/underpinhq/underpin/commit/8b7dd19732bac597a0d1d7d4b3e3007b027dbb24))

## 3.6.0

### Minor Changes

- Add `formatDisplayUrl`, which turns a URL into the short form a reader expects: `https://www.example.com/ai/?utm_source=x&ref=y` becomes `example.com/ai?ref=y`. It drops the protocol, a leading `www.`, every `utm_*` param, common ad click ids such as `fbclid` and `gclid`, and a trailing slash. Other query params and the hash stay. Input that is not a full URL, such as `example.com/a/`, is cleaned the same way. ([548c698](https://github.com/underpinhq/underpin/commit/548c698becdb684e5a8a5e94378ad47cd28a130a))

## 3.5.0

### Minor Changes

- `getClientIp` takes `trustedProxies` and `socketAddress`, for servers behind more than one proxy or reachable directly. Passing either one applies stricter rules: only the entries the trusted proxies wrote are read, and `x-real-ip` is never read. Called as before, it behaves as before. `resolveClientIp` returns the address together with the header it came from. ([64360ad](https://github.com/underpinhq/underpin/commit/64360ad80d022c99780f42232605bddc8a3b5acc))

  New helpers: `timeoutSignal(ms, signal?)` combines a timeout with a caller's `AbortSignal`, `getParentDomains(hostname)` lists a hostname and the domains above it, and `isHostnameAllowed(hostname, site)` checks a hostname against a site's domain and extra hostnames.

  `isHostname` now accepts punycode top-level domains such as `xn--p1ai`.
