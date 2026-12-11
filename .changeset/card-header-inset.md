---
"@underpin/ui": minor
---

Breaking: a `CardHeader` wrapped in a `CardPanel` now gets its padding twice. Set the `CardHeader` directly in the `Card`, and delete any `px-*` or `py-*` you gave it. A block that sets its own inset can use `px-(--card-inset)` to stay on the header's edge. `CardHeader` takes only `size="card"` or `size="panel"` now: `page` and `hero` belong to `SectionHeader`, and no product passed them.

`Card` sets one side inset, `--card-inset` (16px, then 20px from `md`), and `CardHeader`, `CardPanel` and `CardFooter` all pad themselves with it, so header, body and footer text line up on phones too. `CardHeader` now pads itself: the card's inset on every side at `size="card"`, and 14px top and bottom at `size="panel"` with a 52px minimum height. Like `CardPanel`, it draws the hairline above it unless it comes first.
