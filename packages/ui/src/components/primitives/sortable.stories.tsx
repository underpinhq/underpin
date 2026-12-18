import { useState } from "react"
import { expect, fn } from "storybook/test"
import preview from "../../../.storybook/preview"
import { cn } from "../../lib/variants"
import { DragHandle, SortableList, useSortableItem } from "./sortable"

const STEPS = ["Welcome", "Pricing", "Checkout", "Receipt", "Survey"]

function Step({ id, layout }: { id: string; layout: "list" | "grid" }) {
  const sortable = useSortableItem(id)

  return (
    <div
      {...sortable.box}
      className={cn(
        "flex items-center gap-2 rounded-md border bg-surface px-2 text-sm shadow-resting",
        layout === "list" ? "h-10" : "h-20 flex-col justify-center",
        sortable.isDragging && "z-10 shadow-overlay",
      )}
    >
      <DragHandle label={`Reorder ${id}`} sortable={sortable} />
      {id}
    </div>
  )
}

type SortableListArgs = Parameters<typeof SortableList>[0]

function Steps({ ids: initialIds, onMove, ...props }: SortableListArgs) {
  const [ids, setIds] = useState(initialIds)

  function move(from: number, to: number) {
    onMove(from, to)
    setIds(current => {
      const next = [...current]
      const [item] = next.splice(from, 1)
      if (item !== undefined) next.splice(to, 0, item)
      return next
    })
  }

  return (
    <SortableList {...props} ids={ids} describe={index => ids[index]} onMove={move}>
      <div
        className={cn(
          "w-72",
          props.layout === "list" ? "flex flex-col gap-1.5" : "grid w-96 grid-cols-3 gap-2",
        )}
      >
        {ids.map(id => (
          <Step key={id} id={id} layout={props.layout} />
        ))}
      </div>
    </SortableList>
  )
}

const meta = preview.meta({
  component: SortableList,
  subcomponents: { DragHandle },
  args: {
    ids: STEPS,
    layout: "list",
    noun: "step",
    activator: "handle",
    // `Steps` derives item names and positions from the current order.
    describe: () => undefined,
    children: null,
    onMove: fn(),
  },
  render: args => <Steps {...args} />,
})

/** Focus a handle and use the arrow keys to reorder items. */
export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const handle = canvas.getByRole("button", { name: "Reorder Welcome" })
    await expect(handle.offsetWidth).toBe(24)
    await expect(handle.offsetHeight).toBe(24)
    handle.focus()
    await userEvent.keyboard("{ArrowDown}")
    await expect(args.onMove).toHaveBeenCalledWith(0, 1)
    const [first] = canvas.getAllByRole("button", { name: /^Reorder/ })
    await expect(first).toHaveAccessibleName("Reorder Pricing")
  },
})

/** Dragging the item requires 6px of movement. Touching the handle starts a drag immediately. */
export const WholeItem = meta.story({ args: { activator: "both" } })

export const Grid = meta.story({ args: { layout: "grid", activator: "box" } })

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ args, canvas, userEvent }) => {
    canvas.getByRole("button", { name: "Reorder Welcome" }).focus()
    await userEvent.keyboard("{ArrowDown}")
    await expect(args.onMove).not.toHaveBeenCalled()
  },
})
