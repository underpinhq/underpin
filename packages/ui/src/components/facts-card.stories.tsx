import { withStoryWidth } from "../../.storybook/decorators"
import { expectTooltip } from "../../.storybook/play"
import preview from "../../.storybook/preview"
import { Badge } from "./badge"
import { Button } from "./button"
import { CopyFact, FactList, FactsCard } from "./facts-card"
import { RelativeTime } from "./relative-time"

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
      ["Site ID", <CopyFact key="Site ID" value="site_2" />],
      [
        "Public key",
        <CopyFact key="Public key" value="pk_live_9f3a1c7e5b2d4086" tooltip="Copy public key" />,
      ],
    ],
  },
})

/** The heading remains when there are no facts. */
export const Empty = meta.story({ args: { facts: [], description: "No facts recorded yet." } })

/** Place the plain list in `DetailLayout`’s `asideFooter`. Hover over either time for the exact timestamp. */
export const PlainList = meta.story({
  name: "Record metadata",
  args: {
    facts: [
      ["ID", <CopyFact key="ID" value="site_2" />],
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
        <RelativeTime
          key="Updated"
          date="2026-03-02T16:05:00Z"
          reading="ago"
          locale="en-US"
          timeZone="UTC"
        />,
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
