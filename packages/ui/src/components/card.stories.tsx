import type { ComponentProps } from "react"
import { fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { Button } from "./button"
import { Card, CardFooter, CardHeader, CardPanel } from "./card"

/** A plain link, for the `render` slot that takes a link element. */
function HashLink(props: ComponentProps<"a">) {
  return <a {...props} />
}

/** A card holds its parts, so the stories compose them. The width is a settings column's. */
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
        <CardPanel className="text-sm">acme.com</CardPanel>
        <CardPanel className="text-sm">www.acme.com</CardPanel>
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
export const WithFooter = meta.story({
  args: {
    children: (
      <>
        <CardPanel>
          <CardHeader title="Site name" description="Shown in the dashboard and in reports." />
        </CardPanel>
        <CardFooter>
          <span className="mr-auto text-ink-muted text-sm">Changes apply right away.</span>
          <Button variant="secondary" onClick={fn()}>
            Cancel
          </Button>
          <Button onClick={fn()}>Save</Button>
        </CardFooter>
      </>
    ),
  },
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
export const Linked = meta.story({ args: { render: <HashLink href="#site" /> } })
