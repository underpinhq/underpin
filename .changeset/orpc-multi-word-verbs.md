---
"@underpin/orpc": minor
---

A product verb in `verbs` may hold several words, such as `requestChanges`. `expectRouterNaming` then reads `ads.requestChanges` with the operationId `requestAdChanges` as that verb and expects its action path to end with `/request-changes`. Before, the check took only the first word, so no option made that path pass and the procedure needed an exception.
