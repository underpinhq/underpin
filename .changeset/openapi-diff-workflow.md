---
"@underpin/config": minor
---

Adds the `openapi-diff.yml` workflow. It shows a pull request's changes to a public OpenAPI spec, so a repository no longer has to commit the generated spec. It generates the spec on the pull request and on its base with your `generate` command, compares them with oasdiff, and keeps one pull request comment with the changes. A breaking change fails the check until the pull request has the `api-breaking` label. The calling job needs `contents: read` and `pull-requests: write`.
