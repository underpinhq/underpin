import { formatNumber, formatPercent } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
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

export const Unformatted = meta.story({ args: { format: undefined } })

export const Percent = meta.story({ args: { value: 0.42, format: formatPercent } })

export const PrefixAndSuffix = meta.story({ args: { value: 1250, prefix: "$", suffix: "/mo" } })

/** Pass a string such as a dash to display a missing value without formatting. */
export const Empty = meta.story({ args: { value: "—" } })
