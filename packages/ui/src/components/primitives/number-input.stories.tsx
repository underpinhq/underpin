import { expect, fn } from "storybook/test"
import { useStoryValue } from "../../../.storybook/decorators"
import preview from "../../../.storybook/preview"
import { NumberInput } from "./number-input"

const meta = preview.meta({
  component: NumberInput,
  args: { value: 30, onValueChange: fn(), "aria-label": "Retention in days" },
  decorators: [
    Story => (
      <div className="w-48">
        <Story />
      </div>
    ),
  ],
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

export const Integer = meta.story({
  args: { integer: true },
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole("spinbutton", { name: "Retention in days" })
    await userEvent.clear(input)
    await userEvent.type(input, "7.5")
    await expect(args.onValueChange).toHaveBeenLastCalledWith(7)
  },
})

/** Clearing the field returns `null`. */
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
