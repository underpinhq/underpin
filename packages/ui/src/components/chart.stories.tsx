import { expect } from "storybook/test"
import { formatNumber, formatPercent } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { ChartTooltipContent } from "./chart"

/**
 * The tooltip body a chart hands its resolved rows to, shown alone, as it reads over any chart.
 */
const meta = preview.meta({
  component: ChartTooltipContent,
  args: {
    title: "Tue, Mar 3",
    items: [
      {
        key: "visitors",
        label: "Visitors",
        value: formatNumber(1284),
        color: "var(--color-chart-1)",
      },
      {
        key: "signups",
        label: "Sign-ups",
        value: formatNumber(96),
        color: "var(--color-chart-2)",
      },
    ],
  },
})

export const Default = meta.story()

export const ComparedPeriod = meta.story({
  args: {
    items: [
      {
        key: "current",
        label: "This week",
        value: formatNumber(1284),
        color: "var(--color-chart-1)",
      },
      {
        key: "previous",
        label: "Last week",
        value: formatNumber(1107),
        color: "var(--color-chart-1)",
        indicator: "outline",
      },
    ],
  },
})

export const WithDetails = meta.story({
  args: {
    details: [
      { label: "Sessions", value: formatNumber(1630) },
      { label: "Bounce rate", value: formatPercent(0.41) },
    ],
  },
})

export const WithFooter = meta.story({
  args: {
    footer: <p className="text-xs text-ink-muted">Launch post went out at 9:00.</p>,
  },
})

export const ManySeries = meta.story({
  args: {
    items: (
      [
        ["Direct", 612],
        ["Search", 388],
        ["Social", 141],
        ["Email", 97],
        ["Referral", 46],
      ] as const
    ).map(([label, visitors], index) => ({
      key: label.toLowerCase(),
      label,
      value: formatNumber(visitors),
      color: `var(--color-chart-${index + 1})`,
    })),
  },
})

/** A long series name wraps between words, never mid-word, so the panel keeps its width. */
export const LongLabels = meta.story({
  args: {
    className: "max-w-56",
    items: [
      {
        key: "pricing",
        label: "Visitors who opened the pricing page from the newsletter",
        value: formatNumber(312),
        color: "var(--color-chart-1)",
      },
    ],
  },
})

export const WithoutTitle = meta.story({ args: { title: undefined } })

export const AllParts = meta.story({
  args: {
    ...ComparedPeriod.input.args,
    ...WithDetails.input.args,
    ...WithFooter.input.args,
  },
})

export const LongDomain = LongLabels.extend({
  args: {
    items: [
      {
        key: "staging",
        label: "northwindinternationalstaging.example.org",
        value: formatNumber(12481),
        color: "var(--color-chart-1)",
      },
    ],
  },
  play: async ({ canvas }) => {
    const label = canvas.getByText("northwindinternationalstaging.example.org")
    const value = canvas.getByText(formatNumber(12481))
    await expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth)
    await expect(label.getBoundingClientRect().right).toBeLessThan(
      value.getBoundingClientRect().left,
    )
  },
})
