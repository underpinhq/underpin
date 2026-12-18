import { useId } from "react"
import { expect, fn } from "storybook/test"
import { withStoryWidth } from "../../../.storybook/decorators"
import { NORTHWIND } from "../../../.storybook/fixtures"
import preview from "../../../.storybook/preview"
import { Button } from "../primitives/button"
import { DetailRow } from "../primitives/detail-row"
import { Input } from "../primitives/input"
import { Label } from "../primitives/label"
import { Switch } from "../primitives/switch"
import { FormCard, FormSection } from "./form-section"

function SiteRows() {
  const nameId = useId()
  const domainId = useId()

  return (
    <>
      <DetailRow
        density="form"
        label={<Label htmlFor={nameId}>Name</Label>}
        description="Shown in reports and emails."
      >
        <Input id={nameId} defaultValue={NORTHWIND.name} />
      </DetailRow>
      <DetailRow
        density="form"
        label={<Label htmlFor={domainId}>Domain</Label>}
        description="Where the tracking script runs."
      >
        <Input id={domainId} defaultValue={NORTHWIND.domain} />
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
  subcomponents: { FormCard },
  args: {
    title: "General",
    description: "The site’s name and where it runs.",
    children: <SiteRows />,
  },
  decorators: [withStoryWidth("w-160")],
  render: args => <FormCard {...args} />,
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

export const AsForm = meta.type<{ args: { onSave: () => void } }>().story({
  args: { onSave: fn(), footer: <Button type="submit">Save changes</Button> },
  render: ({ onSave, ...args }) => (
    <FormCard
      {...args}
      render={
        <form
          onSubmit={event => {
            event.preventDefault()
            onSave()
          }}
        />
      }
    />
  ),
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save changes" }))
    await expect(args.onSave).toHaveBeenCalledOnce()
  },
})
