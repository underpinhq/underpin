---
"@underpin/ui": minor
---

Breaking: `Card` no longer takes `divided`. Its parts already draw the lines between them: `CardPanel` draws one above itself (none on the first panel), and `CardFooter` draws its own. With `divided` on top, a card with panels drew every line twice. Remove the prop. A card that needs a line between two blocks puts each block in a `CardPanel`.
