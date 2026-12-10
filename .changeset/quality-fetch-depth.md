---
"@underpin/config": minor
---

`quality.yml` takes a `fetch-depth` input, passed to the checkout. Set it to `0` to fetch the whole history, so a command such as `bun test --changed=origin/main` can compare the pull request with its base branch. The default stays `1`.
