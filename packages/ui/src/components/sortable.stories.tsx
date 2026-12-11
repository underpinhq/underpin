import { useState } from "react"
import { expect, fn } from "storybook/test"
import preview from "../../.storybook/preview"
import { cn } from "../lib/variants"
import { DragHandle, SortableList, useSortableItem } from "./sortable"

const STEPS = ["Welcome", "Pricing", "Checkout", "Receipt", "Survey"]

/** One step of the list, its grip at the start. */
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

/** Owns the order as an app does: `onMove` reports a move, and the list gets the new order. */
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

/** Each story renders through `Steps`, so a move reorders the items. */
const meta = preview.meta({
  component: SortableList,
  subcomponents: { DragHandle },
  args: {
    ids: STEPS,
    layout: "list",
    noun: "step",
    activator: "handle",
    // `Steps` replaces both: it names each item by the current order and renders the items.
    describe: () => undefined,
    children: null,
    onMove: fn(),
  },
  render: args => <Steps {...args} />,
})

/** The grip picks its item up; the arrow keys on it move the item one place. */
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

/** A pointer picks up the whole item after 6px, and a finger on the grip lifts it at once. */
export const WholeItem = meta.story({ args: { activator: "both" } })

/** Items that wrap as a grid. */
export const Grid = meta.story({ args: { layout: "grid", activator: "box" } })

/** No item moves, and the grips stop answering. */
export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ args, canvas, userEvent }) => {
    canvas.getByRole("button", { name: "Reorder Welcome" }).focus()
    await userEvent.keyboard("{ArrowDown}")
    await expect(args.onMove).not.toHaveBeenCalled()
  },
})
