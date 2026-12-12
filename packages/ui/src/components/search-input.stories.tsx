import type { ComponentProps } from "react"
import { expect, fn, waitFor } from "storybook/test"
import { useStoryValue } from "../../.storybook/decorators"
import preview from "../../.storybook/preview"
import { SearchInput } from "./search-input"

// Each example holds its own value and still reports changes to Storybook.
function SearchExample(args: ComponentProps<typeof SearchInput>) {
  const [value, setValue] = useStoryValue(args.value)

  return (
    <SearchInput
      {...args}
      value={value}
      onValueChange={next => {
        setValue(next)
        args.onValueChange(next)
      }}
    />
  )
}

const meta = preview.meta({
  component: SearchInput,
  args: {
    value: "",
    onValueChange: fn(),
    placeholder: "Search sites",
    "aria-label": "Search sites",
  },
  // A field fills its container, so each story gives it the width of a toolbar's search.
  decorators: [
    Story => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
  render: args => <SearchExample {...args} />,
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Search sites" }), "acme")
    await expect(args.onValueChange).toHaveBeenLastCalledWith("acme")
  },
})

/** A clear button appears once the field holds a value, and puts focus back in the field. */
export const Filled = meta.story({
  args: { value: "northwind" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Clear search" }))
    await expect(args.onValueChange).toHaveBeenLastCalledWith("")
    await expect(canvas.getByRole("textbox", { name: "Search sites" })).toHaveFocus()
  },
})

/** Waits for a pause in the typing before it searches. */
export const Debounced = meta.story({
  args: { debounce: 300 },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Search sites" }), "globex")
    await expect(args.onValueChange).not.toHaveBeenCalled()
    await waitFor(() => expect(args.onValueChange).toHaveBeenCalledWith("globex"))
    await expect(args.onValueChange).toHaveBeenCalledOnce()
  },
})

export const Sizes = meta.story({
  args: { value: "northwind" },
  render: args => (
    <div className="flex flex-col gap-2">
      <SearchExample {...args} size="sm" />
      <SearchExample {...args} size="md" />
      <SearchExample {...args} size="lg" />
    </div>
  ),
})

export const Disabled = meta.story({
  args: { disabled: true, value: "northwind" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Search sites" })).toBeDisabled()
    await expect(canvas.queryByRole("button", { name: "Clear search" })).toBeNull()
  },
})

export const ReadOnly = meta.story({
  args: { readOnly: true, value: "northwind" },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Search sites" })
    await userEvent.click(field)
    await userEvent.keyboard("{Backspace}")
    await expect(field).toHaveValue("northwind")
    await expect(canvas.queryByRole("button", { name: "Clear search" })).toBeNull()
    await expect(args.onValueChange).not.toHaveBeenCalled()
  },
})
