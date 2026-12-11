import { fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { ChevronsUpDownIcon, SettingsIcon } from "../lib/icons"
import { NavButton, NavButtonShell, NavButtonSkeleton, NavIdentity } from "./nav-button"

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

export const Loading = meta.story({
  render: () => <NavButtonSkeleton avatarShape="square" />,
})

/** The frame around a glyph, for a row that is not an entity. */
export const WithGlyph = meta.story({
  render: () => <NavButtonShell leading={<SettingsIcon />}>Settings</NavButtonShell>,
})

/** The name and detail stack a nav menu's items and headers share. */
export const Identity = meta.story({
  render: () => <NavIdentity name="Ana Lopez" detail="ana@acme.com" />,
})
