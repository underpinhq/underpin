import preview from "../../../.storybook/preview"
import { Badge } from "./badge"
import { Card } from "./card"
import { DetailRow } from "./detail-row"
import { Input } from "./input"
import { Label } from "./label"

const meta = preview.meta({
  component: DetailRow,
  args: { label: "Domain", children: "northwind.io" },
  parameters: { layout: "padded" },
  render: args => (
    <Card className="max-w-160 px-5">
      <dl className="divide-y">
        <DetailRow {...args} />
        <DetailRow density={args.density} label="Plan">
          <Badge tone="brand">Pro</Badge>
        </DetailRow>
        <DetailRow density={args.density} label="Owner">
          Ada Lovelace
        </DetailRow>
      </dl>
    </Card>
  ),
})

export const Default = meta.story()

export const WithDescription = Default.extend({
  args: { description: "Where the site serves its pages." },
})

/** Use compact rows in sidebars where long values can truncate. */
export const Compact = meta.story({
  args: {
    density: "compact",
    label: "Contact",
    children: "ada.lovelace@analytical-engine.example.com",
  },
  render: args => (
    <Card className="w-72 p-4 text-xs">
      <dl className="divide-y">
        <DetailRow {...args} />
        <DetailRow density={args.density} label="Created">
          3 Mar 2026
        </DetailRow>
        <DetailRow density={args.density} label="Visitors">
          92,874
        </DetailRow>
      </dl>
    </Card>
  ),
})

export const Form = meta.story({
  args: {
    density: "form",
    label: <Label htmlFor="detail-row-name">Site name</Label>,
    description: "Shown in the dashboard and in emails.",
    children: <Input id="detail-row-name" defaultValue="Northwind" />,
  },
  render: args => (
    <Card className="@container max-w-180 px-5">
      <div className="divide-y">
        <DetailRow {...args} />
        <DetailRow
          density={args.density}
          label={<Label htmlFor="detail-row-domain">Domain</Label>}
          description="Visits from other domains are dropped."
          below={
            <div className="flex gap-1">
              <Badge variant="outline">northwind.io</Badge>
              <Badge variant="outline">www.northwind.io</Badge>
            </div>
          }
        >
          <Input id="detail-row-domain" defaultValue="northwind.io" />
        </DetailRow>
      </div>
    </Card>
  ),
})

export const FormDisabled = Form.extend({
  args: { children: <Input id="detail-row-name" defaultValue="Northwind" disabled /> },
})
