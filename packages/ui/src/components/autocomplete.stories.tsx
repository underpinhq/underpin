import type { ComponentProps } from "react"
import { expect, fn, screen, waitFor } from "storybook/test"
import preview from "../../.storybook/preview"
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "./autocomplete"

const PATHS = ["/", "/pricing", "/blog", "/blog/launch-week", "/docs", "/docs/install", "/about"]

/** The goal page field: the input, then the suggestions in a popup. `input` goes to the input. */
function renderField(
  args: ComponentProps<typeof Autocomplete>,
  input?: ComponentProps<typeof AutocompleteInput>,
) {
  return (
    <Autocomplete {...args}>
      <AutocompleteInput placeholder="/pricing" aria-label="Goal page" {...input} />
      <AutocompleteContent>
        <AutocompleteEmpty>No pages match.</AutocompleteEmpty>
        <AutocompleteList>
          {(path: string) => (
            <AutocompleteItem key={path} value={path}>
              {path}
            </AutocompleteItem>
          )}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  )
}

/**
 * The value is whatever the reader types; the list only suggests. The popup renders in a portal:
 * query it through `screen`.
 */
const meta = preview.meta({
  component: Autocomplete,
  subcomponents: {
    AutocompleteInput,
    AutocompleteContent,
    AutocompleteList,
    AutocompleteItem,
    AutocompleteEmpty,
  },
  args: { items: PATHS, onValueChange: fn() },
  // A field fills its container, so each story gives it the width of a form column.
  decorators: [
    Story => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
  render: args => renderField(args),
})

/** Waits for the suggestions to finish their entry animation, which starts transparent. */
async function expectList() {
  const list = await screen.findByRole("listbox")
  await waitFor(() => expect(list).toBeVisible())
}

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Goal page" })
    await userEvent.type(input, "/blo")
    await expectList()
    await expect(screen.getAllByRole("option")).toHaveLength(2)
    await userEvent.click(screen.getByRole("option", { name: "/blog/launch-week" }))
    await expect(input).toHaveValue("/blog/launch-week")
    await expect(args.onValueChange).toHaveBeenLastCalledWith(
      "/blog/launch-week",
      expect.anything(),
    )
  },
})

/** A path no suggestion matches is still a value; the list says so. */
export const NoMatches = meta.story({
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Goal page" })
    await userEvent.type(input, "/careers")
    await expect(await screen.findByText("No pages match.")).toBeInTheDocument()
    await expect(input).toHaveValue("/careers")
  },
})

export const Invalid = meta.story({
  args: { defaultValue: "/pricng" },
  render: args => renderField(args, { "aria-invalid": true }),
})

export const Disabled = meta.story({
  args: { disabled: true, defaultValue: "/pricing" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("combobox", { name: "Goal page" })).toBeDisabled()
  },
})
