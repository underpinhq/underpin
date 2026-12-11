---
"@underpin/ui": minor
---

Breaking: `Card` no longer takes `divided`. `CardPanel` and `CardFooter` already draw the lines between a card's parts, so the prop drew each line twice. Delete `divided` from the call, and put each block that needs a line above it in a `CardPanel`.
