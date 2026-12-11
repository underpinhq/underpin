import { formatNumber, formatPercent } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { FormattedNumber } from "./formatted-number"

const meta = preview.meta({
  component: FormattedNumber,
  args: { value: 184_210, format: formatNumber },
  render: args => (
    <span className="text-2xl font-medium text-ink tabular-nums">
      <FormattedNumber {...args} />
    </span>
  ),
})

export const Default = meta.story()

/** Without a formatter, the plain digits. */
export const Unformatted = meta.story({ args: { format: undefined } })

export const Percent = meta.story({ args: { value: 0.42, format: formatPercent } })

export const PrefixAndSuffix = meta.story({ args: { value: 1250, prefix: "$", suffix: "/mo" } })

/** A string renders as it is, such as the dash for a figure with no value. */
export const Empty = meta.story({ args: { value: "—" } })
