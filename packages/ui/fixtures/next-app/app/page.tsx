import { Badge } from "@dirstack/ui/badge"
import { BarList } from "@dirstack/ui/bar-list"
import { BreakdownCard } from "@dirstack/ui/breakdown-card"
import { Button } from "@dirstack/ui/button"
import { ButtonGroup } from "@dirstack/ui/button-group"
import { Callout, CalloutText } from "@dirstack/ui/callout"
import { Card, CardFooter, CardHeader, CardPanel } from "@dirstack/ui/card"
import { CodeBlock } from "@dirstack/ui/code-block"
import { Collapse } from "@dirstack/ui/collapse"
import { DetailRow } from "@dirstack/ui/detail-row"
import { EmptyState } from "@dirstack/ui/empty-state"
import { EntityAvatar } from "@dirstack/ui/entity-avatar"
import { FormSection } from "@dirstack/ui/form-section"
import { FormattedNumber } from "@dirstack/ui/formatted-number"
import { Heading } from "@dirstack/ui/heading"
import { IconSwap } from "@dirstack/ui/icon-swap"
import { InlineAction } from "@dirstack/ui/inline-action"
import { Input } from "@dirstack/ui/input"
import { Kbd } from "@dirstack/ui/kbd"
import { Nav, NavLabel, NavSeparator } from "@dirstack/ui/nav"
import { NavButtonSkeleton, NavIdentity } from "@dirstack/ui/nav-button"
import { Page } from "@dirstack/ui/page"
import { Ping } from "@dirstack/ui/ping"
import { Skeleton } from "@dirstack/ui/skeleton"
import { Stack } from "@dirstack/ui/stack"
import { Steps } from "@dirstack/ui/steps"
import { Switch } from "@dirstack/ui/switch"
import { TextLink } from "@dirstack/ui/text-link"
import { Textarea } from "@dirstack/ui/textarea"

// A server component that renders every component without "use client", each through its own
// subpath, and one client component across the boundary. `check-next` reads the markers.
export default function Home() {
  return (
    <Page>
      <Heading>Server render marker</Heading>
      <Stack>
        <Badge>Badge marker</Badge>
        <Kbd>K</Kbd>
        <Ping />
        <TextLink href="/">Link marker</TextLink>
        <InlineAction>Inline action</InlineAction>
      </Stack>

      <ButtonGroup>
        <Button>Button marker</Button>
      </ButtonGroup>

      <Callout tone="warning">
        <CalloutText>Callout marker</CalloutText>
      </Callout>

      <Card>
        <CardHeader>Card header</CardHeader>
        <CardPanel>
          <DetailRow label="Detail">
            <FormattedNumber value={1234} format={value => `${value} visits`} />
          </DetailRow>
        </CardPanel>
        <CardFooter>Card footer</CardFooter>
      </Card>

      <BreakdownCard title="Breakdown marker">
        <BarList>
          <BarList.Body>
            <BarList.Row label="Row marker" value={3} max={4} />
          </BarList.Body>
        </BarList>
      </BreakdownCard>

      <CodeBlock>code marker</CodeBlock>
      <Collapse open>Collapse marker</Collapse>
      <EmptyState title="Empty marker" />
      <EntityAvatar name="Server Render" />

      <FormSection title="Form section marker">
        <Input aria-label="Input" />
        <Textarea aria-label="Textarea" />
        <Switch aria-label="Switch" />
      </FormSection>

      <IconSwap<"on" | "off"> value="on" marks={{ on: "On", off: "Off" }} />

      <Nav>
        <NavLabel>Nav marker</NavLabel>
        <NavSeparator />
        <NavIdentity name="Identity" detail="Detail" />
        <NavButtonSkeleton />
      </Nav>

      <Skeleton />
      <Steps current={1} total={3} />
    </Page>
  )
}
