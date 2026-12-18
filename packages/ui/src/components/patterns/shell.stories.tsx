import { expect, fn, screen, waitFor, within } from "storybook/test"
import { StoryLink } from "../../../.storybook/components"
import { formatNumber, SITES } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { CalendarIcon, ChevronsUpDownIcon, FileIcon, PlusIcon, SettingsIcon } from "../../lib/icons"
import { Nav, NavLabel, NavLink } from "../composites/nav"
import { Badge } from "../primitives/badge"
import { Button } from "../primitives/button"
import { Card, CardHeader } from "../primitives/card"
import { Page } from "../primitives/page"
import { SectionHeader } from "../primitives/section-header"
import { NavButton } from "./nav-button"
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
        <CardHeader title={site.name} description={`${formatNumber(site.visitors)} visitors`} />
      </Card>
    ))}
  </Page>
)

interface RailTopRowsProps {
  onSearch: () => void
}

function RailTopRows({ onSearch }: RailTopRowsProps) {
  return (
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
      <RailSearch label="Search or jump to…" keys="mod+k" onClick={onSearch} />
    </>
  )
}

const meta = preview.type<{ args: { onSearch: () => void } }>().meta({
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
    nav: NAV,
    footer: FOOTER,
    header: <NavButton label="Acme" avatarShape="square" />,
    children: PAGE,
    onOpenChange: fn(),
    onSearch: fn(),
  },
  render: ({ onSearch, top, ...args }) => (
    <Shell {...args} top={top === undefined ? <RailTopRows onSearch={onSearch} /> : top} />
  ),
  parameters: { layout: "fullscreen" },
})

export const Default = meta.story()

export const BrandOnly = meta.story({
  render: ({ onSearch, ...args }) => (
    <Shell
      {...args}
      top={
        <>
          <RailBrand logo={LOGO} name="Underpin" href="#home" />
          <RailSearch separator label="Search or jump to…" keys="mod+k" onClick={onSearch} />
        </>
      }
    />
  ),
})

export const Wordmark = meta.story({
  args: {
    top: (
      <RailBrand
        logo={<span className="font-display font-semibold text-base">underpin</span>}
        href="#home"
      />
    ),
  },
})

/** Use an area for sections with their own navigation, such as settings. */
export const Area = meta.story({
  args: {
    top: null,
    nav: (
      <AreaRail label="Settings" back={<StoryLink href="#home" />}>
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

export const AreaLoading = meta.story({
  args: {
    top: null,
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

/** Below `lg`, navigation moves into a drawer. */
export const Phone = meta.story({
  args: { headerEnd: <Badge size="sm">{formatNumber(3)} live</Badge> },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open the menu" }))
    const drawer = await screen.findByRole("dialog", { name: "Menu" })
    await waitFor(() => expect(drawer).toBeVisible())
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(true)

    await expect(within(drawer).getByRole("link", { name: "Settings" })).toBeVisible()

    await userEvent.click(within(drawer).getByRole("button", { name: "Close" }))
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false)
  },
})

/** Control the drawer when other components need to open it. */
export const ControlledOpen = Phone.extend({
  args: { open: true },
  play: async () => {
    const drawer = await screen.findByRole("dialog")
    await waitFor(() => expect(drawer).toBeVisible())
  },
})
