---
"@underpin/ui": patch
---

Each component now has its own entry in `exports`, so an import of a subpath that is not a component fails to resolve instead of pointing at a missing file. Import paths stay the same.
