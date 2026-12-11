import { fn } from "storybook/test"
import { StoryLink } from "../../.storybook/components"
import preview from "../../.storybook/preview"
import { Button } from "./button"
import { Card, CardFooter, CardHeader, CardPanel } from "./card"

/**
 * A card holds its parts, so the stories compose them. The decorator sets a settings column's
 * width.
 */
const meta = preview.meta({
  component: Card,
  subcomponents: { CardHeader, CardPanel, CardFooter },
  decorators: [Story => <div className="w-lg">{Story()}</div>],
  args: {
    children: (
      <CardPanel>
        <CardHeader title="Tracking script" description="Add it to every page you want counted." />
      </CardPanel>
    ),
  },
})

export const Default = meta.story()

/** Panels divide with a hairline. */
export const Panels = meta.story({
  args: {
    children: (
      <>
        <CardPanel>
          <CardHeader title="Domains" description="The addresses this site answers on." />
        </CardPanel>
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

/** The actions for the card's own body sit in the band under it. */
export const WithFooter = meta
  .type<{ args: { onCancel: () => void; onSave: () => void } }>()
  .story({
    args: { onCancel: fn(), onSave: fn() },
    render: ({ onCancel, onSave, ...args }) => (
      <Card {...args}>
        <CardPanel>
          <CardHeader title="Site name" description="Shown in the dashboard and in reports." />
        </CardPanel>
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
      <CardPanel>
        <CardHeader
          title="API keys"
          description="Keys read your sites’ data from a script."
          actions={
            <Button variant="secondary" size="sm">
              New key
            </Button>
          }
        />
      </CardPanel>
    ),
  },
})

/** A card that links somewhere lifts under the pointer. */
export const Linked = meta.story({ args: { render: <StoryLink href="#site" /> } })
