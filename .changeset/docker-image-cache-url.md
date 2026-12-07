---
"@underpin/config": minor
---

The `docker-image.yml` workflow takes a `cache-url` input, the cache service for its layer cache. Avrea runners need `https://cache.avrea.com/`. Without it, their builds fall back to GitHub's slower cache.
