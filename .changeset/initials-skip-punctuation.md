---
"@underpin/utils": patch
---

`getInitials` skips punctuation and math symbols at the start of a word, so "Tangent (tangent.place)" gives "TT" instead of "T(" and "Acme & Co" gives "AC" instead of "A&". A name of three or more characters with nothing but punctuation now gives an empty string.
