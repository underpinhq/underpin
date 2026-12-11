import { SITES, formatNumber } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { PlusIcon } from "../lib/icons"
import { Button } from "./button"
import { Card, CardHeader, CardPanel } from "./card"
import { Page } from "./page"
import { SectionHeader } from "./section-header"

/** A page's header, then its blocks, 20px apart. */
const meta = preview.meta({
  component: Page,
  args: {
    children: (
      <>
        <SectionHeader
          title="Sites"
          description="Every site you track, and its visitors this month."
          actions={<Button prefix={<PlusIcon />}>New site</Button>}
        />
        {SITES.slice(0, 3).map(site => (
          <Card key={site.id}>
            <CardPanel>
              <CardHeader
                title={site.name}
                description={`${formatNumber(site.visitors)} visitors`}
              />
            </CardPanel>
          </Card>
        ))}
      </>
    ),
  },
  parameters: { layout: "padded" },
})

export const Default = meta.story()

/** A single column for forms and settings, centred in the content. */
export const Narrow = meta.story({
  args: {
    width: "narrow",
    children: (
      <>
        <SectionHeader title="Settings" description="The name and address of this site." />
        <Card>
          <CardPanel>
            <CardHeader title="Site name" description="Shown in the dashboard and in reports." />
          </CardPanel>
        </Card>
        <Card>
          <CardPanel>
            <CardHeader title="Domain" description="The address the script reports from." />
          </CardPanel>
        </Card>
      </>
    ),
  },
})
