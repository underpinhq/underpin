---
"@underpin/checks": minor
---

Apply `allow` to each match instead of the whole line. A line with an allowed match and a forbidden one, such as `Intl.DisplayNames` next to `Intl.NumberFormat`, now fails. An `allow` pattern must overlap the match it passes: `href=` before a URL no longer passes the URL, so widen it to `href="https?://[^"]*"`. The `hosts` match now runs to the end of the URL, so a pattern for an allowed host overlaps it. A line longer than 4096 characters keeps its finding without `allow`, since JavaScript matches the patterns.
