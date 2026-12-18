import { fn } from "storybook/test"
import { StoryLink } from "../../../.storybook/components"
import { withStoryWidth } from "../../../.storybook/decorators"
import preview from "../../../.storybook/preview"
import { FileIcon } from "../../lib/icons"
import { Button } from "./button"
import { Card, CardFooter, CardHeader, CardPanel } from "./card"
import { EmptyState } from "./empty-state"

const meta = preview.meta({
  component: Card,
  subcomponents: { CardHeader, CardPanel, CardFooter },
  decorators: [withStoryWidth("w-lg")],
  args: {
    children: (
      <CardHeader title="Tracking script" description="Add it to every page you want counted." />
    ),
  },
})

export const Default = meta.story()

/** `EmptyState` supplies its own padding, so place it directly inside the card. */
export const WithEmptyState = meta.story({
  args: {
    children: (
      <EmptyState
        icon={<FileIcon />}
        title="No reports yet"
        description="Reports you save from the dashboard show up here."
      />
    ),
  },
})

export const Panels = meta.story({
  args: {
    children: (
      <>
        <CardHeader title="Domains" description="The addresses this site answers on." />
        <CardPanel className="text-sm">acme.test</CardPanel>
        <CardPanel className="text-sm">www.acme.test</CardPanel>
      </>
    ),
  },
})

export const PanelSizes = meta.story({
  args: {
    children: (
      <>
        <CardPanel size="md" className="text-sm">
          A medium panel, the default.
        </CardPanel>
        <CardPanel size="lg" className="text-sm">
          A large panel, for a card with room to breathe.
        </CardPanel>
        <CardPanel size="none" className="px-2 py-1 text-sm">
          A panel with no padding of its own sets an inset per side.
        </CardPanel>
      </>
    ),
  },
})

export const WithFooter = meta
  .type<{ args: { onCancel: () => void; onSave: () => void } }>()
  .story({
    args: { onCancel: fn(), onSave: fn() },
    render: ({ onCancel, onSave, ...args }) => (
      <Card {...args}>
        <CardHeader title="Site name" description="Shown in the dashboard and in reports." />
        <CardFooter>
          <span className="mr-auto text-ink-muted text-sm">Changes apply right away.</span>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onSave}>Save</Button>
        </CardFooter>
      </Card>
    ),
  })

export const HeaderActions = meta.story({
  args: {
    children: (
      <CardHeader
        title="API keys"
        description="Keys read your sites’ data from a script."
        actions={
          <Button variant="secondary" size="sm">
            New key
          </Button>
        }
      />
    ),
  },
})

export const Linked = meta.story({ args: { render: <StoryLink href="#site" /> } })
