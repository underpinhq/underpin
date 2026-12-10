---
"@underpin/config": minor
---

`docker-image.yml` no longer writes the layer cache from a pull request. A pull request still reads the default branch's layers and its own, but skips the export, which took 85–93 s of a 126–135 s build in Highseat and Revinel. A push to the default branch writes the cache as before. Set the new `pull-request-cache` input to `write` to keep writing `<cache-scope>-pr` from pull requests.
