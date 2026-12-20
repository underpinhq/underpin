---
"@underpin/email": minor
---

Breaking: the Chute transport posts each email to `POST /v1/workspaces/{workspace}/emails/send` instead of `POST /v1/workspaces/{workspace}/emails`, the path Chute renamed its send route to. This version needs a Chute deploy that serves `POST /emails/send`. Against an older Chute every send fails, so upgrade Chute first. The Chute client's contact paths do not change.
