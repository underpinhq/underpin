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
  decorators: [
    Story => (
      <Card className="w-160 max-w-story">
        <Story />
      </Card>
    ),
  ],
})

export const Default = meta.story({})

export const WithFooter = meta.story({ args: { footer: <Button>Save changes</Button> } })

export const WithActions = meta.story({
  args: {
    actions: (
      <Button size="sm" variant="secondary">
        Reset
      </Button>
    ),
  },
})

/** Omit the section title when the page heading already names the section. */
export const Untitled = meta.story({ args: { title: undefined, description: undefined } })
