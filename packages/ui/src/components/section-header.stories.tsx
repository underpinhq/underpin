import { type ComponentProps, useState } from "react"
import { expect } from "storybook/test"
import preview from "../../.storybook/preview"
import { PlusIcon, SettingsIcon } from "../lib/icons"
import { Avatar } from "./avatar"
import { Button } from "./button"
import {
  BackLink,
  SectionHeader,
  SectionHeaderActions,
  SectionHeaderBack,
  SectionHeaderBody,
  SectionHeaderDescription,
  SectionHeaderTitle,
} from "./section-header"
import { Tabs, TabsList, TabsTrigger } from "./tabs"

const ACTIONS = (
  <>
    <Button variant="secondary" prefix={<SettingsIcon />} aria-label="Settings" />
    <Button prefix={<PlusIcon />}>New site</Button>
  </>
)

/** A plain link, for the `render` slot that takes a link element. */
function HashLink(props: ComponentProps<"a">) {
  return <a {...props} />
}

/** A header runs the width of what it heads, so the stories run on the page's. */
const meta = preview.meta({
  component: SectionHeader,
  subcomponents: {
    BackLink,
    SectionHeaderTitle,
    SectionHeaderDescription,
    SectionHeaderBody,
    SectionHeaderActions,
    SectionHeaderBack,
  },
  args: { title: "Sites", description: "Every site you track, and its visitors this month." },
  parameters: { layout: "padded" },
})

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Sites" })).toBeInTheDocument()
  },
})

export const WithActions = meta.story({ args: { actions: ACTIONS } })

/** A record's page links back to the list it belongs to. */
export const WithBack = meta.story({
  args: {
    title: "acme.com",
    description: "Added on March 1, 2026",
    back: <BackLink render={<HashLink href="#sites" />}>Sites</BackLink>,
    actions: ACTIONS,
  },
})

export const WithLeading = meta.story({
  args: {
    title: "Acme",
    description: "acme.com",
    leading: <Avatar size="2xl" shape="square" name="Acme" />,
  },
})

/** A row of tabs under the title, whose underline is the header's bottom edge. */
export const WithTabs = meta.story({
  render: function Render(args) {
    const [tab, setTab] = useState("active")

    return (
      <SectionHeader
        {...args}
        actions={ACTIONS}
        tabs={
          <Tabs value={tab} onValueChange={value => setTab(String(value))}>
            <TabsList variant="underline" aria-label="Site views">
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="archived">Archived</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
    )
  },
  play: async ({ canvas, userEvent }) => {
    const archived = canvas.getByRole("tab", { name: "Archived" })
    await userEvent.click(archived)
    await expect(archived).toHaveAttribute("aria-selected", "true")
  },
})

/** The card scale: an `h2` at the card's size. */
export const Card = meta.story({ args: { size: "card", actions: ACTIONS } })

/** The dashboard panel scale. */
export const Panel = meta.story({ args: { size: "panel", description: undefined } })

/** The centred scale of the sign-in and callback screens. */
export const Hero = meta.story({
  args: {
    size: "hero",
    alignment: "center",
    title: "Welcome back",
    description: "Sign in to see your sites.",
  },
})

/** A long title truncates instead of squeezing the buttons. */
export const NoWrap = meta.story({
  args: {
    wrap: false,
    title: (
      <span className="block truncate">blog.acme.com/how-we-cut-our-hosting-bill-in-half</span>
    ),
    description: undefined,
    actions: ACTIONS,
  },
  decorators: [Story => <div className="w-lg">{Story()}</div>],
})

/** A bespoke body, composed from the parts. */
export const Composed = meta.story({
  args: { title: undefined, description: undefined },
  render: args => (
    <SectionHeader {...args}>
      <SectionHeaderBody>
        <SectionHeaderTitle>Good afternoon, Ana</SectionHeaderTitle>
        <SectionHeaderDescription>3 sites · 36,650 visitors this month</SectionHeaderDescription>
      </SectionHeaderBody>
      <SectionHeaderActions>{ACTIONS}</SectionHeaderActions>
    </SectionHeader>
  ),
})

/** On a phone the actions keep the title's line and the description runs under both. */
export const Phone = meta.story({
  args: { actions: ACTIONS },
  globals: { viewport: { value: "mobile1", isRotated: false } },
})
