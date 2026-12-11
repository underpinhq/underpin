import { NORTHWIND } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { Button } from "./button"
import { Card } from "./card"
import { DetailRow } from "./detail-row"
import { FormSection } from "./form-section"
import { Input } from "./input"
import { Label } from "./label"
import { Switch } from "./switch"

function SiteRows() {
  return (
    <>
      <DetailRow
        density="form"
        label={<Label htmlFor="section-site-name">Name</Label>}
        description="Shown in reports and emails."
      >
        <Input id="section-site-name" defaultValue={NORTHWIND.name} />
      </DetailRow>
      <DetailRow
        density="form"
        label={<Label htmlFor="section-site-domain">Domain</Label>}
        description="Where the tracking script runs."
      >
        <Input id="section-site-domain" defaultValue={NORTHWIND.domain} />
      </DetailRow>
      <DetailRow
        density="form"
        label="Public dashboard"
        description="Anyone with the link sees it."
      >
        <Switch aria-label="Public dashboard" />
      </DetailRow>
    </>
  )
}

const meta = preview.meta({
  component: FormSection,
  args: {
    title: "General",
    description: "The site’s name and where it runs.",
    children: <SiteRows />,
  },
  // A section is a card's body, at the width of a settings page.
  decorators: [
    Story => (
      <Card className="w-160 max-w-[calc(100vw-2rem)]">
        <Story />
      </Card>
    ),
  ],
})

export const Default = meta.story({})

/** The save button on the band under the rows. */
export const WithFooter = meta.story({ args: { footer: <Button>Save changes</Button> } })

/** An action at the end of the title line. */
export const WithActions = meta.story({
  args: {
    actions: (
      <Button size="sm" variant="secondary">
        Reset
      </Button>
    ),
  },
})

/** No heading, for a section the page header above already names. */
export const Untitled = meta.story({ args: { title: undefined, description: undefined } })
