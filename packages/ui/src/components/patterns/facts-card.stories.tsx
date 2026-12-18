import { withStoryWidth } from "../../../.storybook/decorators"
import { formatNumber, NORTHWIND } from "../../../.storybook/fixtures"
import { expectTooltip } from "../../../.storybook/play"
import preview from "../../../.storybook/preview"
import { RelativeTime } from "../composites/relative-time"
import { Badge } from "../primitives/badge"
import { Button } from "../primitives/button"
import { CopyFact, FactList, FactsCard } from "./facts-card"

const meta = preview.meta({
  component: FactsCard,
  subcomponents: { FactList, CopyFact },
  args: {
    title: "Site",
    facts: [
      ["Domain", NORTHWIND.domain],
      [
        "Plan",
        <Badge key="Plan" tone="brand">
          {NORTHWIND.plan}
        </Badge>,
      ],
      ["Visitors", formatNumber(NORTHWIND.visitors)],
      ["Created", <RelativeTime key="Created" date="2026-01-14T09:30:00Z" />],
    ],
  },
  decorators: [withStoryWidth("w-90")],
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

/** Missing values appear as a dash. Long values truncate. */
export const MissingValues = meta.story({
  args: {
    facts: [
      ["Domain", "a-very-long-subdomain.northwind-industries.example.com"],
      ["Owner", null],
      ["Last visit", undefined],
    ],
  },
})

export const CopyValues = meta.story({
  args: {
    title: "Keys",
    facts: [
      ["Site ID", <CopyFact key="Site ID" value={NORTHWIND.id} />],
      [
        "Public key",
        <CopyFact key="Public key" value="pk_live_9f3a1c7e5b2d4086" tooltip="Copy public key" />,
      ],
    ],
  },
})

/** The heading remains when there are no facts. */
export const Empty = meta.story({ args: { facts: [], description: "No facts recorded yet." } })

/** Use this list in the `asideFooter` slot of `DetailLayout`. Hover over a timestamp for the exact time. */
export const PlainList = meta.story({
  name: "Record metadata",
  args: {
    facts: [
      ["ID", <CopyFact key="ID" value={NORTHWIND.id} />],
      [
        "Created",
        <RelativeTime
          key="Created"
          date="2026-01-14T09:30:00Z"
          reading="date"
          locale="en-US"
          timeZone="UTC"
        />,
      ],
      [
        "Updated",
        <RelativeTime key="Updated" date="2026-03-02T16:05:00Z" locale="en-US" timeZone="UTC" />,
      ],
    ],
  },
  render: ({ facts }) => <FactList variant="plain" facts={facts} />,
  play: async ({ canvas, userEvent }) => {
    const created = canvas.getByText("Jan 14, 2026")
    await userEvent.hover(created)
    await expectTooltip(/January 14, 2026/)
    await userEvent.unhover(created)
    await userEvent.hover(canvas.getByText("20 hours ago"))
    await expectTooltip(/March 2, 2026/)
  },
})
