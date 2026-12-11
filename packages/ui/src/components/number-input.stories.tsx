import { expect, fn } from "storybook/test"
import { useStoryValue } from "../../.storybook/decorators"
import preview from "../../.storybook/preview"
import { NumberInput } from "./number-input"

const meta = preview.meta({
  component: NumberInput,
  args: { value: 30, onValueChange: fn(), "aria-label": "Retention in days" },
  // A field fills its container, so each story gives it the width of a form column.
  decorators: [
    Story => (
      <div className="w-48">
        <Story />
      </div>
    ),
  ],
  // The field is controlled, so the story holds its value and still reports each change.
  render: function Render(args) {
    const [value, setValue] = useStoryValue(args.value)

    return (
      <NumberInput
        {...args}
        value={value}
        onValueChange={next => {
          setValue(next)
          args.onValueChange(next)
        }}
      />
    )
  },
})

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("spinbutton", { name: "Retention in days" })
    await userEvent.clear(input)
    await expect(args.onValueChange).toHaveBeenLastCalledWith(undefined)
    await userEvent.type(input, "90")
    await expect(args.onValueChange).toHaveBeenLastCalledWith(90)
  },
})

/** Parses whole numbers only, for a count. */
export const Integer = meta.story({
  args: { integer: true },
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("spinbutton", { name: "Retention in days" })
    await userEvent.clear(input)
    await userEvent.type(input, "7.5")
    await expect(args.onValueChange).toHaveBeenLastCalledWith(7)
  },
})

/** A cleared field yields `null`, for a constraint that a patch clears. */
export const Nullable = meta.story({
  args: { value: 0.5, nullable: true, step: 0.1, "aria-label": "Sample rate" },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.clear(canvas.getByRole("spinbutton", { name: "Sample rate" }))
    await expect(args.onValueChange).toHaveBeenLastCalledWith(null)
  },
})

export const Empty = meta.story({ args: { value: undefined, placeholder: "30" } })

export const Invalid = meta.story({ args: { value: -5, "aria-invalid": true } })

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("spinbutton")).toBeDisabled()
  },
})
