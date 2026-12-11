import { Link } from "@tanstack/react-router"
import { expect } from "storybook/test"
import { withRouter } from "../../.storybook/decorators"
import preview from "../../.storybook/preview"
import { CalendarIcon, FileIcon, MailIcon, SearchIcon, SettingsIcon } from "../lib/icons"
import { Nav, NavLabel, NavLink, NavSeparator } from "./nav"

/** The decorator sets a rail's width, on the canvas a rail sits on. */
const meta = preview.meta({
  component: Nav,
  subcomponents: { NavLink, NavLabel, NavSeparator },
  args: {
    "aria-label": "Workspace",
    children: (
      <>
        <NavLink href="#pages" icon={<FileIcon />} active>
          Pages
        </NavLink>
        <NavLink href="#events" icon={<CalendarIcon />}>
          Events
        </NavLink>
        <NavLink href="#search" icon={<SearchIcon />}>
          Search terms
        </NavLink>
        <NavLink href="#settings" icon={<SettingsIcon />}>
          Settings
        </NavLink>
      </>
    ),
  },
  decorators: [Story => <div className="w-56 border bg-canvas">{Story()}</div>],
})

/** The current page is a raised key, marked `aria-current="page"`. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Pages" })).toHaveAttribute(
      "aria-current",
      "page",
    )
  },
})

export const WithoutIcons = meta.story({
  args: {
    children: (
      <>
        <NavLink href="#general" active>
          General
        </NavLink>
        <NavLink href="#members">Members</NavLink>
        <NavLink href="#billing">Billing</NavLink>
      </>
    ),
  },
})

/** A figure and a status dot at the row's end. */
export const WithCounts = meta.story({
  args: {
    children: (
      <>
        <NavLink href="#inbox" icon={<MailIcon />} count={12}>
          Inbox
        </NavLink>
        <NavLink href="#pages" icon={<FileIcon />} dot="success" pulse>
          Live
        </NavLink>
        <NavLink href="#events" icon={<CalendarIcon />} dot="warning" count={3}>
          Failed checks
        </NavLink>
      </>
    ),
  },
})

const SITE_ROWS = (
  <>
    <NavLabel>Site</NavLabel>
    <NavLink href="#settings" icon={<SettingsIcon />}>
      Settings
    </NavLink>
  </>
)

/** Groups under labels, parted by a hairline that spans the rail. */
export const Groups = meta.story({
  args: {
    "aria-label": "Reports",
    children: (
      <>
        <NavLabel>Reports</NavLabel>
        <NavLink href="#pages" icon={<FileIcon />} active>
          Pages
        </NavLink>
        <NavLink href="#events" icon={<CalendarIcon />}>
          Events
        </NavLink>
      </>
    ),
  },
  render: args => (
    <>
      <Nav {...args} />
      <NavSeparator />
      <Nav {...args} aria-label="Site">
        {SITE_ROWS}
      </Nav>
    </>
  ),
})

/**
 * Rows that are router links, through `render`. The router's link marks the row of the current
 * path as the page, with no `active` of its own.
 */
export const RouterLinks = meta.story({
  decorators: [withRouter],
  parameters: { router: { path: "/events" } },
  args: {
    children: (
      <>
        <NavLink render={<Link to="/pages" />} icon={<FileIcon />}>
          Pages
        </NavLink>
        <NavLink render={<Link to="/events" />} icon={<CalendarIcon />}>
          Events
        </NavLink>
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const pages = canvas.getByRole("link", { name: "Pages" })
    await expect(canvas.getByRole("link", { name: "Events" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    await userEvent.click(pages)
    await expect(pages).toHaveAttribute("aria-current", "page")
  },
})
