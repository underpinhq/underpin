import { useState } from "react"
import { expect, fn, screen } from "storybook/test"
import { NORTHWIND, SITES } from "../../../.storybook/fixtures"
import { expectOpen } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { ChevronsUpDownIcon, SettingsIcon } from "../../lib/icons"
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "../primitives/menu"
import { NavButton, NavButtonShell, NavButtonSkeleton, NavIdentity } from "./nav-button"

function paintAvatar(token: string) {
  const canvas = document.createElement("canvas")
  canvas.width = 40
  canvas.height = 40
  const context = canvas.getContext("2d")
  // Resolve `light-dark()` through a DOM element before passing the colour to canvas.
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

export const Outline = meta.story({ args: { variant: "outline" } })

/** Use a square avatar for a site or workspace switcher. */
export const Square = meta.story({ args: { label: "Acme", avatarShape: "square" } })

export const SiteSwitcher = meta.story({
  args: { avatarShape: "square", variant: "outline" },
  parameters: {
    controls: { exclude: ["label"] },
    docs: { story: { inline: false, iframeHeight: "360px" } },
  },
  render: function Render(args) {
    const [site, setSite] = useState(NORTHWIND)

    return (
      <Menu defaultOpen>
        <MenuTrigger render={<NavButton {...args} label={site.name} />} />
        <MenuContent align="start" label="Switch site">
          <NavIdentity className="gap-0.5 p-2" name={site.name} detail={site.domain} />
          <MenuSeparator />
          {SITES.slice(0, 3)
            .filter(option => option.id !== site.id)
            .map(option => (
              <MenuItem key={option.id} onClick={() => setSite(option)}>
                {option.name}
              </MenuItem>
            ))}
        </MenuContent>
      </Menu>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const menu = await expectOpen("menu", "Switch site")
    await expect(menu).toHaveTextContent(NORTHWIND.domain)
    await userEvent.click(screen.getByRole("menuitem", { name: "Acme" }))
    await expect(canvas.getByRole("button", { name: "Acme" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
  },
})

export const LongLabel = meta.story({ args: { label: "Northwind Traders International" } })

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

export const WithGlyph = meta.story({
  args: { label: "Settings" },
  render: ({ label, ...args }) => (
    <NavButtonShell {...args} leading={<SettingsIcon />}>
      {label}
    </NavButtonShell>
  ),
})

export const Identity = meta.story({
  render: ({ label }) => <NavIdentity name={label} detail="ana@acme.test" />,
})
