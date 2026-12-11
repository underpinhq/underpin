import preview from "../../.storybook/preview"
import { Badge } from "./badge"
import { Button } from "./button"
import { CopyFact, FactList, FactsCard } from "./facts-card"
import { RelativeTime } from "./relative-time"

/** A card for a detail page's side column, so each story gives it that column's 360px. */
const meta = preview.meta({
  component: FactsCard,
  subcomponents: { FactList, CopyFact },
  args: {
    title: "Site",
    facts: [
      ["Domain", "northwind.io"],
      [
        "Plan",
        <Badge key="Plan" tone="brand">
          Pro
        </Badge>,
      ],
      ["Visitors", "92,874"],
      ["Created", <RelativeTime key="Created" date="2026-01-14T09:30:00Z" />],
    ],
  },
  decorators: [
    Story => (
      <div className="w-90 max-w-[calc(100vw-2rem)]">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story()

export const WithDescription = meta.story({
  args: { description: "The record as the API returns it." },
})

export const WithActions = meta.story({
  args: {
    actions: (
      <Button variant="secondary" size="sm">
        Edit
      </Button>
    ),
  },
})

/** A missing value reads as a dash, and a long one cuts off with an ellipsis. */
export const MissingValues = meta.story({
  args: {
    facts: [
      ["Domain", "a-very-long-subdomain.northwind-industries.example.com"],
      ["Owner", null],
      ["Last visit", undefined],
    ],
  },
})

/** A machine value in mono, with its copy button. */
export const CopyValues = meta.story({
  args: {
    title: "Keys",
    facts: [
      ["Site ID", <CopyFact key="Site ID" value="site_2" />],
      [
        "Public key",
        <CopyFact key="Public key" value="pk_live_9f3a1c7e5b2d4086" tooltip="Copy public key" />,
      ],
    ],
  },
})

/** With no facts, the card holds its heading alone. */
export const Empty = meta.story({ args: { facts: [], description: "No facts recorded yet." } })

/**
 * The plain list under a detail page's side column: each value right after its label, with no
 * card around it.
 */
export const PlainList = meta.story({
  args: {
    facts: [
      ["ID", <CopyFact key="ID" value="site_2" />],
      ["Created", <RelativeTime key="Created" date="2026-01-14T09:30:00Z" />],
      ["Updated", <RelativeTime key="Updated" date="2026-03-02T16:05:00Z" />],
    ],
  },
  render: ({ facts }) => <FactList variant="plain" facts={facts} />,
})
