import preview from "../../.storybook/preview"
import { ArrowUpRightIcon, CheckIcon } from "../lib/icons"
import { Badge } from "./badge"

const TONES = ["neutral", "brand", "success", "warning", "danger"] as const

const meta = preview.meta({
  component: Badge,
  args: { children: "Published" },
})

export const Default = meta.story({})

export const Tones = meta.story({
  render: args => (
    <div className="flex items-center gap-2">
      {TONES.map(tone => (
        <Badge key={tone} {...args} tone={tone}>
          {tone}
        </Badge>
      ))}
    </div>
  ),
})

export const Outline = Tones.extend({ args: { variant: "outline" } })

export const Solid = Tones.extend({ args: { variant: "solid" } })

export const Sizes = meta.story({
  render: args => (
    <div className="flex items-center gap-2">
      <Badge {...args} size="sm" />
      <Badge {...args} size="md" />
      <Badge {...args} size="lg" />
    </div>
  ),
})

/** A record's status: an outline badge led by a dot in its tone. */
export const WithDot = meta.story({
  render: () => (
    <div className="flex items-center gap-2">
      <Badge variant="outline" tone="success" dot>
        Published
      </Badge>
      <Badge variant="outline" tone="warning" dot>
        Scheduled
      </Badge>
      <Badge variant="outline" dot>
        Draft
      </Badge>
    </div>
  ),
})

/** A status that is live right now. */
export const Pulse = meta.story({
  args: { tone: "success", variant: "outline", dot: true, pulse: true, children: "Live" },
})

export const WithIcon = meta.story({
  args: { tone: "success", prefix: <CheckIcon />, children: "Verified" },
})

/** Rendered as a link, it darkens under the pointer. */
export const AsLink = meta.story({
  args: {
    tone: "brand",
    suffix: <ArrowUpRightIcon />,
    children: "Changelog",
    render: props => <a {...props} href="#changelog" />,
  },
})
