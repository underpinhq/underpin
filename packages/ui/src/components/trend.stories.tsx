import { formatNumber } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { Trend } from "./trend"

/** The `locale` arg reads the figures in English, whatever the machine's language. */
const meta = preview.meta({
  component: Trend,
  args: { change: 0.06, locale: "en-US" },
})

export const Default = meta.story()

export const Down = meta.story({ args: { change: -0.12 } })

/** A change that rounds to zero reads as a result, in the full ink. */
export const NoChange = meta.story({ args: { change: 0.004 } })

/**
 * A change that rounds to zero renders nothing, for a stat that prints its compared figure
 * beside it.
 */
export const HideZero = meta.story({
  args: { change: 0.004, hideZero: true },
  render: args => (
    <span className="text-sm">
      Visitors {formatNumber(1284)} <Trend {...args} />
      <span className="text-ink-muted"> vs. {formatNumber(1279)}</span>
    </span>
  ),
})

/** One decimal turns the same small move into a figure with an arrow. */
export const Precision = meta.story({ args: { change: 0.004, precision: 1 } })

/** For a figure where down is good, such as a bounce rate. */
export const Inverted = meta.story({ args: { change: -0.08, invert: true } })

/** From tenfold up the change reads as a multiplier. */
export const Multiplier = meta.story({ args: { change: 23.7 } })

export const CustomFormat = meta.story({
  args: { change: 0.25, format: magnitude => `${formatNumber(Math.round(magnitude * 100))} pts` },
})

/** Sized by the text around it, so it fits a stat's label row and a heading alike. */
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
