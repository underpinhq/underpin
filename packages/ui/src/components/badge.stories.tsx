import preview from "../../.storybook/preview"
import { ArrowUpRightIcon, CheckIcon } from "../lib/icons"
import { Badge } from "./badge"

const SIZES = ["sm", "md", "lg"] as const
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
        <Badge key={tone} {...args} tone={tone} />
      ))}
    </div>
  ),
})

export const Outline = Tones.extend({ args: { variant: "outline" } })

export const Solid = Tones.extend({ args: { variant: "solid" } })

export const Sizes = meta.story({
  render: args => (
    <div className="flex items-center gap-2">
      {SIZES.map(size => (
        <Badge key={size} {...args} size={size} />
      ))}
    </div>
  ),
})

/** A record's status: an outline badge led by a dot in its tone. */
export const WithDot = Tones.extend({ args: { variant: "outline", dot: true } })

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

/** Compare the space around each dot and icon. A pulse keeps the label in place. */
export const Spacing = meta.story({
  render: () => (
    <div className="grid grid-cols-3 items-center justify-items-center gap-x-3 gap-y-4 sm:gap-x-8">
      {SIZES.map(size => (
        <div
          key={size}
          className="grid row-span-7 grid-rows-subgrid items-center justify-items-center"
        >
          <span className="font-mono text-xs text-ink-muted">{size}</span>
          <Badge size={size}>Published</Badge>
          <Badge size={size} variant="outline" tone="success" dot>
            Live
          </Badge>
          <Badge size={size} variant="outline" tone="success" dot pulse>
            Live
          </Badge>
          <Badge size={size} tone="success" prefix={<CheckIcon />}>
            Verified
          </Badge>
          <Badge size={size} tone="brand" suffix={<ArrowUpRightIcon />}>
            Changelog
          </Badge>
          <Badge size={size} tone="brand" prefix={<CheckIcon />} suffix={<ArrowUpRightIcon />}>
            Ready
          </Badge>
        </div>
      ))}
    </div>
  ),
})
