import { fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { DangerRow } from "./danger-row"
import { DangerZoneCard } from "./danger-zone-card"

const meta = preview.meta({
  component: DangerZoneCard,
  args: {
    children: (
      <>
        <DangerRow
          label="Reset statistics"
          description="Deletes every recorded visit. The site and its settings stay."
          trigger="Reset statistics…"
          title="Reset Northwind’s statistics?"
          confirmDescription="Every recorded visit is deleted."
          action="Reset statistics"
          onConfirm={fn()}
        />
        <DangerRow
          label="Delete site"
          description="Deletes the site, its statistics and its settings."
          trigger="Delete site…"
          title="Delete Northwind?"
          confirmDescription="Its reports and settings go with it."
          action="Delete site"
          confirm={{ text: "northwind.io" }}
          onConfirm={fn()}
        />
      </>
    ),
  },
  decorators: [
    Story => (
      <div className="w-160">
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({})

export const CustomText = meta.story({
  args: { title: "Leave workspace", description: "You lose access to every site in it." },
})
