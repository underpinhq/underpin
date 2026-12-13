---
"@underpin/ui": patch
---

`PerformanceCard` centers custom empty states at the same height as the chart. You can omit the height and alignment classes on `empty`.

`TimeSeriesChartSkeleton` and chart errors keep the chart’s height when the page uses a different root font size. You can still set a custom skeleton height with `className`.
