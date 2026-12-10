---
"@underpin/utils": patch
---

`getInitials` counts by code point, so an emoji or another character outside the Basic Multilingual Plane stays whole instead of splitting into half a surrogate pair. It also splits words on any whitespace, not only single spaces.
