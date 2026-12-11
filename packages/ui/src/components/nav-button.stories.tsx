import { fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { ChevronsUpDownIcon, SettingsIcon } from "../lib/icons"
import { NavButton, NavButtonShell, NavButtonSkeleton, NavIdentity } from "./nav-button"

/**
 * A square of one token's colour as an image URL, so an avatar has a photo to show without a
 * network request.
 */
function paintAvatar(token: string) {
  const canvas = document.createElement("canvas")
  canvas.width = 40
  canvas.height = 40
  const context = canvas.getContext("2d")
  // The token is a `light-dark()` pair a canvas cannot parse, so an element resolves it first.
  const probe = document.createElement("div")
  probe.style.backgroundColor = `var(${token})`
  document.body.append(probe)
  if (context) {
    context.fillStyle = getComputedStyle(probe).backgroundColor
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  probe.remove()
  return canvas.toDataURL()
}

/** The decorator sets a rail's width, on the canvas a rail sits on. */
const meta = preview.meta({
  component: NavButton,
  subcomponents: { NavButtonShell, NavButtonSkeleton, NavIdentity },
  args: {
    label: "Ana Lopez",
    suffix: <ChevronsUpDownIcon className="ml-auto" />,
    onClick: fn(),
  },
  decorators: [Story => <div className="w-56 bg-canvas p-3">{Story()}</div>],
})

export const Default = meta.story()

/** An edged row on a card surface, at the toolbar's control height. */
export const Outline = meta.story({ args: { variant: "outline" } })

/** A site or workspace switcher takes a square avatar. */
export const Square = meta.story({ args: { label: "Acme", avatarShape: "square" } })

export const LongLabel = meta.story({ args: { label: "Northwind Traders International" } })

/** A person's photo, which the avatar shows in place of the initials. */
export const WithAvatar = meta.story({
  loaders: [() => ({ avatar: paintAvatar("--color-chart-1") })],
  render: (args, { loaded }) => <NavButton {...args} avatar={loaded.avatar} />,
})

export const Loading = meta.story({
  args: { avatarShape: "square" },
  render: ({ variant, avatarShape }) => (
    <NavButtonSkeleton variant={variant} avatarShape={avatarShape} />
  ),
})

/** The frame around a glyph, for a row that is not an entity. */
export const WithGlyph = meta.story({
  args: { label: "Settings" },
  render: ({ label, ...args }) => (
    <NavButtonShell {...args} leading={<SettingsIcon />}>
      {label}
    </NavButtonShell>
  ),
})

/** The name and detail stack a nav menu's items and headers share. */
export const Identity = meta.story({
  render: ({ label }) => <NavIdentity name={label} detail="ana@acme.test" />,
})
