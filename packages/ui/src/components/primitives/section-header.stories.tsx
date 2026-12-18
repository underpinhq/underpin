import { useState } from "react"
import { expect } from "storybook/test"
import { StoryLink } from "../../../.storybook/components"
import { formatNumber } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { PlusIcon, SettingsIcon } from "../../lib/icons"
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

export const Default = meta.story()

export const WithActions = meta.story({ args: { actions: ACTIONS } })

export const WithCount = WithActions.extend({ args: { count: 19_311 } })

export const CenteredCount = meta.story({ args: { alignment: "center", count: "42 matches" } })

export const WithBack = meta.story({
  args: {
    title: "acme.test",
    description: "Added on March 1, 2026",
    back: <BackLink render={<StoryLink href="#sites" />}>Sites</BackLink>,
    actions: ACTIONS,
  },
})

export const WithLeading = meta.story({
  args: {
    title: "Acme",
    description: "acme.test",
    leading: <Avatar size="2xl" shape="square" name="Acme" />,
  },
})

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

export const Card = meta.story({ args: { size: "card", actions: ACTIONS } })

export const EmptyCard = Card.extend({ args: { count: 0 } })

export const Panel = meta.story({ args: { size: "panel", description: undefined } })

/** Use for sign-in and callback pages. */
export const Hero = meta.story({
  args: {
    size: "hero",
    alignment: "center",
    title: "Welcome back",
    description: "Sign in to see your sites.",
  },
})

const LONG_TITLE = "blog.acme.test/how-we-cut-our-hosting-bill-in-half"

/** The title truncates to leave room for actions. */
export const NoWrap = meta.story({
  args: {
    wrap: false,
    title: <span className="block truncate">{LONG_TITLE}</span>,
    description: undefined,
    actions: ACTIONS,
  },
  decorators: [Story => <div className="w-lg">{Story()}</div>],
})

export const NoWrapWithCount = NoWrap.extend({
  args: { count: 325, title: <span>{LONG_TITLE}</span> },
  play: async ({ canvas }) => {
    const title = canvas.getByText(LONG_TITLE)
    await expect(title.scrollWidth).toBeGreaterThan(title.clientWidth)
    await expect(title).toHaveStyle({ textOverflow: "ellipsis" })
    await expect(canvas.getByText("325")).toBeVisible()
  },
})

export const Composed = meta.story({
  args: { title: undefined, description: undefined },
  render: args => (
    <SectionHeader {...args}>
      <SectionHeaderBody>
        <SectionHeaderTitle>Good afternoon, Ana</SectionHeaderTitle>
        <SectionHeaderDescription>
          3 sites · {formatNumber(36_650)} visitors this month
        </SectionHeaderDescription>
      </SectionHeaderBody>
      <SectionHeaderActions>{ACTIONS}</SectionHeaderActions>
    </SectionHeader>
  ),
})

export const CustomCount = meta.story({
  args: { title: undefined, description: undefined },
  render: args => (
    <SectionHeader {...args}>
      <SectionHeaderBody>
        <SectionHeaderTitle count={<strong>3 of 10</strong>}>Sites</SectionHeaderTitle>
      </SectionHeaderBody>
    </SectionHeader>
  ),
})

/** On phones the description spans the title and actions. */
export const Phone = meta.story({
  args: { actions: ACTIONS },
  globals: { viewport: { value: "mobile1", isRotated: false } },
})

export const PhoneWithCount = Phone.extend({ args: { count: "324 matches" } })
