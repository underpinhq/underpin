# @underpin/favicon

## 0.1.1

### Patch Changes

- The `findFavicon` docs now explain when you can cache a miss, when a provider failure rejects the lookup and why an invalid host returns `null` without a request. ([eb47448](https://github.com/underpinhq/underpin/commit/eb474482a8d115af8b8b2a4940f6d2d8f793d155))
- Updated dependencies
  - @underpin/fetch@0.1.2
  - @underpin/utils@3.8.3

## 0.1.0

### Minor Changes

- First release of `@underpin/favicon`, the favicon lookup from `@underpin/analytics/favicon` as a package of its own, with the same exports. `findFavicon(domain, providers)` asks each provider in turn and returns the first icon. `directProvider()` downloads the site's own `/favicon.ico` through `@underpin/fetch`, `googleProvider()` asks Google's s2 service and `logoDevProvider({ token })` asks logo.dev. Every provider reads the image type from the bytes and refuses SVG. `resolveLandingHost(url)` finds where a short link lands, with every hop checked. It installs only `@underpin/fetch` and `@underpin/utils`. ([7c5424d](https://github.com/underpinhq/underpin/commit/7c5424da583defd0a256a67d37a8e5767e4d2507))
