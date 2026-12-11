import preview from "../../.storybook/preview"
import { Badge } from "./badge"
import { Card } from "./card"
import { DetailRow } from "./detail-row"
import { Input } from "./input"
import { Label } from "./label"

/**
 * The story's args go to the first row, and the rows after it share only its density. Rows sit
 * in a `divide-y` parent that draws the hairlines between them, inside a card. A
 * `comfortable` or `compact` row is a `dt` and a `dd`, so its parent is a `dl`.
 */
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

/** For a sidebar timeline: a long value cuts off with an ellipsis at the row's end. */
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

/**
 * An editable settings row: the label and its description at the start, the control at the
 * end. It splits into two columns once its own `@container` is wide enough.
 */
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

/** A disabled control's label drops its pointer. */
export const FormDisabled = Form.extend({
  args: { children: <Input id="detail-row-name" defaultValue="Northwind" disabled /> },
})
