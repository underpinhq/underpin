import preview from "../../../.storybook/preview"
import { RelativeTime } from "../composites/relative-time"
import { CopyFact, FactList, FactsCard } from "../patterns/facts-card"
import { Badge } from "./badge"
import { Card, CardPanel } from "./card"
import { DetailLayout } from "./detail-layout"

function Panel({ title, className }: { title: string; className?: string }) {
  return (
    <Card className={className}>
      <CardPanel>
        <p className="font-medium text-sm">{title}</p>
        <p className="mt-1 text-ink-muted text-sm">The record's own content goes here.</p>
      </CardPanel>
    </Card>
  )
}

const meta = preview.meta({
  component: DetailLayout,
  args: {
    children: (
      <>
        <Panel title="Overview" className="h-64" />
        <Panel title="Activity" className="h-96" />
      </>
    ),
    status: (
      <FactsCard
        title="Status"
        facts={[
          [
            "State",
            <Badge key="State" tone="success">
              Live
            </Badge>,
          ],
          ["Last visit", <RelativeTime key="Last visit" date="2026-03-03T11:42:00Z" />],
        ]}
      />
    ),
    aside: (
      <FactsCard
        title="Site"
        facts={[
          ["Domain", "northwind.io"],
          [
            "Plan",
            <Badge key="Plan" tone="brand">
              Pro
            </Badge>,
          ],
          ["Visitors", "92,874"],
        ]}
      />
    ),
    asideFooter: (
      <FactList
        variant="plain"
        facts={[
          ["ID", <CopyFact key="ID" value="site_2" />],
          ["Created", <RelativeTime key="Created" date="2026-01-14T09:30:00Z" />],
          ["Updated", <RelativeTime key="Updated" date="2026-03-02T16:05:00Z" />],
        ]}
      />
    ),
  },
  parameters: { layout: "padded" },
})

export const Default = meta.story()

export const MainOnly = meta.story({
  args: { status: undefined, aside: undefined, asideFooter: undefined },
})

/** The sidebar stays in view only when it fits the viewport. */
export const Sticky = meta.story({
  args: {
    sticky: true,
    children: (
      <>
        <Panel title="Overview" className="h-160" />
        <Panel title="Activity" className="h-160" />
      </>
    ),
  },
})

/** Below `lg`, status moves above the main content and remaining details follow it. */
export const Phone = meta.story({
  globals: { viewport: { value: "mobile1", isRotated: false } },
})
