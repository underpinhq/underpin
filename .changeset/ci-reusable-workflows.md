---
"@underpin/config": minor
---

Add two reusable GitHub workflows for pull request checks. `quality.yml` installs Bun and the dependencies, then runs your list of check commands and reports each one. `docker-image.yml` builds a Dockerfile without pushing it, with a GitHub Actions cache that pull requests cannot write into for the default branch. See "CI workflows" in the README.
