import { formatNumber } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { Trend } from "./trend"

const meta = preview.meta({
  component: Trend,
  args: { change: 0.06, locale: "en-US" },
})

export const Default = meta.story()

export const Down = meta.story({ args: { change: -0.12 } })

export const NoChange = meta.story({ args: { change: 0.004 } })

/** `hideZero` also hides changes that round to zero. */
export const HideZero = meta.story({
  args: { change: 0.004, hideZero: true },
  render: args => (
    <span className="text-sm">
      Visitors {formatNumber(1284)} <Trend {...args} />
      <span className="text-ink-muted"> vs. {formatNumber(1279)}</span>
    </span>
  ),
})

/** Increase precision to show changes that would otherwise round to zero. */
export const Precision = meta.story({ args: { change: 0.004, precision: 1 } })

/** Invert the tone for metrics where a decrease is good, such as bounce rate. */
export const Inverted = meta.story({ args: { change: -0.08, invert: true } })

/** Changes of tenfold or more appear as multipliers. */
export const Multiplier = meta.story({ args: { change: 23.7 } })

export const CustomFormat = meta.story({
  args: { change: 0.25, format: magnitude => `${formatNumber(Math.round(magnitude * 100))} pts` },
})

export const InText = meta.story({
  render: args => (
    <div className="flex flex-col gap-2">
      <span className="text-xs">
        Visitors <Trend {...args} />
      </span>
      <span className="text-sm">
        Visitors <Trend {...args} />
      </span>
      <span className="text-2xl">
        Visitors <Trend {...args} />
      </span>
    </div>
  ),
})
