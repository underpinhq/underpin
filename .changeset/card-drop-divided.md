---
"@underpin/ui": minor
---

Breaking: `Card` no longer takes `divided`. `CardPanel` and `CardFooter` already draw the lines between a card's parts, so the prop drew each line twice. Delete `divided` from the call, and put each block after the first in a `CardPanel`, with `size="none"` for one that sets its own inset, such as a `CardHeader` over a flush `DataTable`.
