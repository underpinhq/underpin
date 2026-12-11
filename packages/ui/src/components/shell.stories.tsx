import type { ComponentProps } from "react"
import { expect, fn, screen, waitFor, within } from "storybook/test"
import { formatNumber, SITES } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { CalendarIcon, ChevronsUpDownIcon, FileIcon, PlusIcon, SettingsIcon } from "../lib/icons"
import { Badge } from "./badge"
import { Button } from "./button"
import { Card, CardHeader, CardPanel } from "./card"
import { Nav, NavLabel, NavLink } from "./nav"
import { NavButton } from "./nav-button"
import { Page } from "./page"
import { SectionHeader } from "./section-header"
import {
  AreaRail,
  AreaRailGroup,
  AreaRailSkeleton,
  RailBottom,
  RailBrand,
  RailSearch,
  RailTop,
  Shell,
} from "./shell"

/** A product's mark: a tile in the ink colour. */
const LOGO = <span className="size-5 rounded-sm bg-ink" />

const NAV = (
  <Nav aria-label="Site">
    <NavLabel>Reports</NavLabel>
    <NavLink href="#overview" icon={<CalendarIcon />} active>
      Overview
    </NavLink>
    <NavLink href="#pages" icon={<FileIcon />} count={SITES.length}>
      Pages
    </NavLink>
    <NavLink href="#settings" icon={<SettingsIcon />}>
      Settings
    </NavLink>
  </Nav>
)

const FOOTER = (
  <RailBottom aria-label="Account">
    <NavButton label="Ana Lopez" suffix={<ChevronsUpDownIcon className="ml-auto" />} />
  </RailBottom>
)

/** The page a dashboard route renders inside the shell. */
const PAGE = (
  <Page>
    <SectionHeader
      sticky
      title="Overview"
      description="Visitors across every site this month."
      actions={<Button prefix={<PlusIcon />}>New site</Button>}
    />
    {SITES.map(site => (
      <Card key={site.id}>
        <CardPanel>
          <CardHeader title={site.name} description={`${formatNumber(site.visitors)} visitors`} />
        </CardPanel>
      </Card>
    ))}
  </Page>
)

/** A plain link, for the `render` slot that takes a link element. */
function HashLink(props: ComponentProps<"a">) {
  return <a {...props} />
}

/** The shell is a whole window, so every story fills the frame. */
const meta = preview.meta({
  component: Shell,
  subcomponents: {
    RailBrand,
    RailTop,
    RailSearch,
    RailBottom,
    AreaRail,
    AreaRailGroup,
    AreaRailSkeleton,
  },
  args: {
    top: (
      <>
        <RailBrand logo={LOGO} name="Underpin" href="#home" end={<Badge size="sm">Beta</Badge>} />
        <RailTop aria-label="Current site">
          <NavButton
            variant="outline"
            label="Acme"
            avatarShape="square"
            suffix={<ChevronsUpDownIcon className="ml-auto" />}
          />
        </RailTop>
        <RailSearch label="Search or jump to…" keys="mod+k" onClick={fn()} />
      </>
    ),
    nav: NAV,
    footer: FOOTER,
    header: <NavButton label="Acme" avatarShape="square" />,
    children: PAGE,
    onOpenChange: fn(),
  },
  parameters: { layout: "fullscreen" },
})

export const Default = meta.story()

/** A brand with no switcher under it, and a hairline before the search. */
export const BrandOnly = meta.story({
  args: {
    top: (
      <>
        <RailBrand logo={LOGO} name="Underpin" href="#home" />
        <RailSearch separator label="Search or jump to…" keys="mod+k" onClick={fn()} />
      </>
    ),
  },
})

/** An area with its own sections, such as settings, in place of the product's rows. */
export const Area = meta.story({
  args: {
    top: undefined,
    nav: (
      <AreaRail label="Settings" back={<HashLink href="#home" />}>
        <AreaRailGroup aria-label="Site settings" label="Site">
          <NavLink href="#general" active>
            General
          </NavLink>
          <NavLink href="#domains">Domains</NavLink>
        </AreaRailGroup>
        <AreaRailGroup aria-label="Account settings" label="Account">
          <NavLink href="#profile">Profile</NavLink>
          <NavLink href="#billing">Billing</NavLink>
        </AreaRailGroup>
      </AreaRail>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Leave settings" })).toHaveAttribute(
      "href",
      "#home",
    )
  },
})

/** An area's rail while its rows load. */
export const AreaLoading = meta.story({
  args: {
    top: undefined,
    nav: (
      <AreaRailSkeleton
        groups={[
          { label: "Site", rows: 2 },
          { label: "Account", rows: 2 },
        ]}
      />
    ),
  },
})

/** Under `lg` the rail gives way to a bar, and its toggle opens the rows in a drawer. */
export const Phone = meta.story({
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open the menu" }))
    const drawer = await screen.findByRole("dialog")
    await waitFor(() => expect(drawer).toBeVisible())
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(true)

    await expect(within(drawer).getByRole("link", { name: "Settings" })).toBeVisible()

    await userEvent.keyboard("{Escape}")
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false)
  },
})
