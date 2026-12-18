"use client"

import {
  type Announcements,
  closestCenter,
  DndContext,
  defaultDropAnimationSideEffects,
  type DropAnimation,
  DragOverlay,
  KeyboardSensor,
  type Modifier,
  MouseSensor,
  type PointerSensorProps,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import {
  type AnimateLayoutChanges,
  defaultAnimateLayoutChanges,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { clamp } from "@underpin/utils"
import {
  createContext,
  type KeyboardEvent,
  type MouseEvent,
  type MouseEventHandler,
  type ReactNode,
  type TouchEvent,
  use,
  useState,
} from "react"
import { GripIcon } from "../../lib/icons"
import { cn } from "../../lib/variants"

/**
 * Use `box` to drag the whole item or `handle` to keep fields interactive. With `both`, touching
 * the grip skips the long press. Arrow keys move one step in `handle` and `both` modes.
 */
export type SortableActivator = "box" | "handle" | "both"

interface SortableListSettings {
  activator: SortableActivator
  lifted: boolean
  step: (id: string, offset: -1 | 1) => void
}

const SortableListContext = createContext<SortableListSettings>({
  activator: "handle",
  lifted: false,
  step: () => {},
})

// The drop animation needs the reordered items in the same render as the drop.
const DROP_ANIMATION: DropAnimation = {
  duration: 250,
  easing: "cubic-bezier(0.2, 0, 0, 1)",
  sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: "0" } } }),
}

const GRIP_ATTRIBUTE = "data-sortable-grip"

function isOnGrip(event: Event) {
  return event.target instanceof Element && event.target.closest(`[${GRIP_ATTRIBUTE}]`) !== null
}

// A short movement threshold keeps taps intact and skips the long press on the grip.
class GripTouchSensor extends TouchSensor {
  constructor(props: PointerSensorProps) {
    const options = isOnGrip(props.event)
      ? { ...props.options, activationConstraint: { distance: 2 } }
      : props.options
    super({ ...props, options })
  }
}

function keepInList({ transform, draggingNodeRect, containerNodeRect }: Parameters<Modifier>[0]) {
  if (!draggingNodeRect || !containerNodeRect) return { ...transform, x: 0 }
  const top = containerNodeRect.top - draggingNodeRect.top
  const bottom = containerNodeRect.bottom - draggingNodeRect.bottom
  return { ...transform, x: 0, y: clamp(transform.y, top, bottom) }
}

// Only animate neighbours while the overlay returns to its slot.
function animateUnderLiftedCopy(args: Parameters<AnimateLayoutChanges>[0]) {
  if (args.wasDragging) return false
  return defaultAnimateLayoutChanges(args)
}

interface SortableListProps {
  /** Pass IDs in display order. */
  ids: string[]
  layout: "list" | "grid"
  /** Singular term for screen reader announcements, such as “step”. */
  noun: string
  /** Accessible name for the item at each index. */
  describe: (index: number) => string | undefined
  activator: SortableActivator
  disabled?: boolean
  /** A copy that follows the pointer. Omit to move the item itself. */
  renderOverlay?: (index: number) => ReactNode
  onMove: (from: number, to: number) => void
  children: ReactNode
}

/**
 * Lets users reorder a list or grid by dragging or using the keyboard. Call `useSortableItem` in
 * each item.
 */
export function SortableList({
  ids,
  layout,
  noun,
  describe,
  activator,
  disabled,
  renderOverlay,
  onMove,
  children,
}: SortableListProps) {
  const [activeId, setActiveId] = useState<string>()
  const [stepped, setStepped] = useState("")
  // Dialogs intercept arrow keys before a document-level drag listener can receive them.
  const box = activator !== "handle"
  const keyboardDrags = activator === "box"
  const keyboard = useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: box ? 6 : 2 } }),
    useSensor(activator === "both" ? GripTouchSensor : TouchSensor, {
      activationConstraint: box ? { delay: 250, tolerance: 5 } : { distance: 2 },
    }),
    keyboardDrags ? keyboard : undefined,
  )

  function at(id: UniqueIdentifier) {
    const index = ids.indexOf(String(id))
    return `${describe(index) ?? `The ${noun}`}, position ${index + 1} of ${ids.length}`
  }

  const announcements: Announcements = {
    onDragStart: event => `Picked up ${at(event.active.id)}.`,
    onDragOver: event => (event.over ? `Over ${at(event.over.id)}.` : undefined),
    onDragEnd: event =>
      event.over ? `Dropped the ${noun} at ${at(event.over.id)}.` : `The ${noun} was dropped.`,
    onDragCancel: () => "Move cancelled.",
  }

  const instructions = keyboardDrags
    ? [
        `To pick up a ${noun}, press Space or Enter.`,
        "Use the arrow keys to move it, then press Space or Enter to drop it, or Escape to cancel.",
      ].join(" ")
    : `To move the ${noun} up or down, press the arrow keys.`

  function step(id: string, offset: -1 | 1) {
    if (disabled) return
    const from = ids.indexOf(id)
    const to = from + offset
    if (from < 0 || to < 0 || to >= ids.length) return
    onMove(from, to)
    setStepped(`Moved ${describe(from) ?? `the ${noun}`} to position ${to + 1} of ${ids.length}.`)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={layout === "list" && !renderOverlay ? [keepInList] : undefined}
      // Keep the live region outside the list so it does not pick up a divider.
      accessibility={{
        announcements,
        container: typeof document === "undefined" ? undefined : document.body,
        screenReaderInstructions: { draggable: instructions },
      }}
      onDragStart={event => setActiveId(String(event.active.id))}
      onDragCancel={() => setActiveId(undefined)}
      onDragEnd={event => {
        setActiveId(undefined)
        if (!event.over) return
        const from = ids.indexOf(String(event.active.id))
        const to = ids.indexOf(String(event.over.id))
        if (from < 0 || to < 0 || from === to) return
        onMove(from, to)
      }}
    >
      <SortableListContext value={{ activator, lifted: !!renderOverlay, step }}>
        <SortableContext
          items={ids}
          strategy={layout === "list" ? verticalListSortingStrategy : rectSortingStrategy}
          disabled={disabled}
        >
          {children}
        </SortableContext>
      </SortableListContext>

      {!keyboardDrags && (
        <span aria-live="assertive" className="sr-only">
          {stepped}
        </span>
      )}

      {renderOverlay && (
        <DragOverlay dropAnimation={DROP_ANIMATION}>
          {activeId !== undefined && renderOverlay(ids.indexOf(activeId))}
        </DragOverlay>
      )}
    </DndContext>
  )
}

/** Spread `box` on the item and pass the hook result to `DragHandle` as `sortable`. */
export function useSortableItem(id: string) {
  const { activator, lifted, step } = use(SortableListContext)
  const {
    setNodeRef,
    setActivatorNodeRef,
    listeners,
    attributes,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id,
    animateLayoutChanges: lifted ? animateUnderLiftedCopy : defaultAnimateLayoutChanges,
  })

  const pointer = {
    onMouseDown: (event: MouseEvent) => listeners?.onMouseDown?.(event),
    onTouchStart: (event: TouchEvent) => listeners?.onTouchStart?.(event),
  }

  return {
    isDragging,
    box: {
      ref: setNodeRef,
      style: { transform: CSS.Translate.toString(transform), transition },
      ...(activator !== "handle" && pointer),
    },
    handle: {
      ref: setActivatorNodeRef,
      ...attributes,
      ...(activator === "handle" && pointer),
      [GRIP_ATTRIBUTE]: "",
      onKeyDown: (event: KeyboardEvent) => {
        if (activator === "box") {
          listeners?.onKeyDown?.(event)
          return
        }
        const offset = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : undefined
        if (!offset) return
        event.preventDefault()
        step(id, offset)
      },
    },
  }
}

export type SortableItem = ReturnType<typeof useSortableItem>

interface DragHandleProps {
  /** Name the action and item, for example “Reorder Pricing”. */
  label: string
  /** Pass `undefined` on an overlay to keep its grip inactive. */
  sortable: SortableItem | undefined
  className?: string
  onClick?: MouseEventHandler<HTMLButtonElement>
  onAuxClick?: MouseEventHandler<HTMLButtonElement>
}

/**
 * Gives a sortable item a keyboard control. Dragging the grip in a phone sheet keeps the sheet
 * open.
 */
export function DragHandle({ label, sortable, className, onClick, onAuxClick }: DragHandleProps) {
  return (
    <button
      type="button"
      {...sortable?.handle}
      aria-label={label}
      data-base-ui-swipe-ignore=""
      className={cn(
        "relative flex size-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-ink-muted active:cursor-grabbing",
        "pointer-coarse:before:absolute pointer-coarse:before:-inset-x-1 pointer-coarse:before:-inset-y-1.5",
        className,
      )}
      onClick={onClick}
      onAuxClick={onAuxClick}
    >
      <GripIcon className="size-4" />
    </button>
  )
}
