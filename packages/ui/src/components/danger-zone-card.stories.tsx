import { fn } from "storybook/test"
import { NORTHWIND } from "../../.storybook/fixtures"
import preview from "../../.storybook/preview"
import { DangerRow } from "./danger-row"
import { DangerZoneCard } from "./danger-zone-card"

/** The card holds one `DangerRow` per action, each confirming through its own handler. */
const meta = preview.type<{ args: { onReset: () => void; onDelete: () => void } }>().meta({
  component: DangerZoneCard,
  // The rows are built in `render`, around the handlers.
  args: { children: undefined, onReset: fn(), onDelete: fn() },
  parameters: { controls: { exclude: ["children"] } },
  decorators: [
    Story => (
      <div className="w-160 max-w-[calc(100vw-2rem)]">
        <Story />
      </div>
    ),
  ],
  render: ({ onReset, onDelete, ...args }) => (
    <DangerZoneCard {...args}>
      <DangerRow
        label="Reset statistics"
        description="Deletes every recorded visit. The site and its settings stay."
        trigger="Reset statistics…"
        title={`Reset ${NORTHWIND.name}’s statistics?`}
        confirmDescription="Every recorded visit is deleted."
        action="Reset statistics"
        onConfirm={onReset}
      />
      <DangerRow
        label="Delete site"
        description="Deletes the site, its statistics and its settings."
        trigger="Delete site…"
        title={`Delete ${NORTHWIND.name}?`}
        confirmDescription="Its reports and settings go with it."
        action="Delete site"
        confirm={{ text: NORTHWIND.domain }}
        onConfirm={onDelete}
      />
    </DangerZoneCard>
  ),
})

export const Default = meta.story({})

export const CustomText = meta.story({
  args: { title: "Leave workspace", description: "You lose access to every site in it." },
})
