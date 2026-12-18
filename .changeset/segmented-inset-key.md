---
"@underpin/ui": patch
---

The segmented `SegmentedControl`, `Tabs` and `MenuSegmentedGroup` draw the chosen option as a key inset 2px in its track, with corners one step smaller than the track's. The key takes the plain edge and the overlay fill, so in dark it sits a step above the card, and the track loses its inner shadow. Each size keeps its height (32, 28 and 24px), so the control still lines up with fields and buttons. `cn` and `variants` now treat `h-control`, `min-h-control` and the other `control` spacing classes as sizes, so a later `h-7` replaces `h-control` instead of sitting beside it.
