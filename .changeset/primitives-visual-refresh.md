---
"@underpin/ui": minor
---

`Checkbox`, `Radio` and `Switch` draw their checked state in one flat brand tone, with the fill reaching the edge instead of sitting inside a darker brand border.

`Switch` lifts its knob with the new `shadow-knob`, as soft in dark as in light, so a checked knob no longer draws a dark rim on the brand track. A checked track has no inner shadow.

`RadioCard` marks the chosen card with the brand edge and the brand's subtle tint instead of a grey fill.

`Tooltip` renders a label tooltip in the other theme, dark on a light page and light on a dark one, with tighter padding and no shadow. Rich tooltips, including `TooltipPanel variant="rich"`, keep the page's own surface.

`Badge` with `dot` keeps a neutral shell in the soft and outline variants, so only the dot carries the tone. A solid badge keeps its tone.

`CodeBlock` has a 1px edge and a thin scrollbar with no track. Pass `copyValue` to show a copy button in its top corner.
