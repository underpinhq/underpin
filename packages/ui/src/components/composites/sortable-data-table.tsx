"use client"

import type { RowData } from "@tanstack/react-table"
import { createContext, type MouseEvent as ReactMouseEvent, use } from "react"
import { DataTableRowWrapperContext, type DataTableRowWrapperProps } from "../../lib/data-table-row"
import { cn } from "../../lib/variants"
import {
  DragHandle,
  type SortableItem,
  SortableList,
  useSortableItem,
} from "../primitives/sortable"
import { DataTable, type DataTableLabels, type DataTableProps } from "./data-table"

export interface SortableDataTableLabels extends DataTableLabels {
  /** Accessible name for the grip, using `getRowLabel`. */
  reorder: (name: string) => string
}

type HandleVisibility = "always" | "hover"

interface SortableSettings {
  disabled: boolean
  handleVisibility: HandleVisibility
  reorder: SortableDataTableLabels["reorder"]
}

function formatReorderLabel(name: string) {
  return `Reorder ${name}`
}

const SortableSettingsContext = createContext<SortableSettings>({
  disabled: false,
  handleVisibility: "always",
  reorder: formatReorderLabel,
})

interface DragHandleValue extends SortableSettings {
  name: string
  // The overlay shows an inactive grip.
  sortable?: SortableItem
}

const DragHandleContext = createContext<DragHandleValue | undefined>(undefined)

const GUTTER_CLASSES =
  "[--table-start:--spacing(6)] md:[--table-start:--spacing(7)] pointer-coarse:[--compact-row-min:--spacing(11)]"

// Keep adjacent rows’ grip targets from overlapping.
const GRIP_HIT_AREA_CLASSES =
  "h-full max-h-10 after:absolute after:inset-y-0 after:-start-1 after:w-6 md:after:w-7 pointer-coarse:max-h-11 pointer-coarse:after:w-11!"

// Touch screens need visible grips because they cannot hover.
const HIDDEN_AT_REST_CLASSES =
  "[@media(hover:hover)]:group-[:not(:hover,:focus-within)]/row:opacity-0"

const DRAGGED_ROW_CLASSES = "bg-fill hover:bg-fill *:invisible"

function SortableRow({ rowId, label, children }: DataTableRowWrapperProps) {
  const settings = use(SortableSettingsContext)
  const sortable = useSortableItem(rowId)

  return (
    <DragHandleContext value={{ ...settings, name: label, sortable }}>
      {children({ ...sortable.box, className: cn(sortable.isDragging && DRAGGED_ROW_CLASSES) })}
    </DragHandleContext>
  )
}

interface DataTableDragHandleProps {
  className?: string
}

// Preserve modifier keys so the grip opens links just like the rest of the row.
function forwardToRowLink(event: ReactMouseEvent<HTMLButtonElement>) {
  const row = event.currentTarget.closest('[role="row"], [role="listitem"]')
  const link = row?.querySelector("[data-row-link]")
  if (!link) return
  const { detail, button, metaKey, ctrlKey, shiftKey, altKey } = event
  link.dispatchEvent(
    new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      view: window,
      detail,
      button,
      metaKey,
      ctrlKey,
      shiftKey,
      altKey,
    }),
  )
}

// Keyboard presses on the grip are for reordering.
function openRow(event: ReactMouseEvent<HTMLButtonElement>) {
  if (event.detail === 0) return
  forwardToRowLink(event)
}

// Middle clicks fire `auxclick` only.
function openRowInNewTab(event: ReactMouseEvent<HTMLButtonElement>) {
  if (event.button !== 1) return
  forwardToRowLink(event)
}

/** Place the grip in a cell’s `leading` slot. Clicking without dragging follows the row link. */
export function DataTableDragHandle({ className }: DataTableDragHandleProps) {
  const handle = use(DragHandleContext)
  if (!handle) return null

  return (
    <DragHandle
      label={handle.reorder(handle.name)}
      sortable={handle.sortable}
      className={cn(
        "absolute inset-y-0 start-1 z-10 my-auto size-5 pointer-coarse:before:hidden transition-opacity duration-150 ease-out",
        !handle.sortable
          ? "opacity-100"
          : [
              handle.disabled
                ? "cursor-default touch-auto opacity-45 active:cursor-default"
                : [
                    GRIP_HIT_AREA_CLASSES,
                    "opacity-45 group-hover/row:opacity-100 focus-visible:opacity-100",
                  ],
              handle.handleVisibility === "hover" && HIDDEN_AT_REST_CLASSES,
            ],
        className,
      )}
      onClick={handle.sortable ? openRow : undefined}
      onAuxClick={handle.sortable ? openRowInNewTab : undefined}
    />
  )
}

export interface SortableDataTableProps<TData extends RowData> extends Omit<
  DataTableProps<TData>,
  "labels"
> {
  /** Singular term for screen reader announcements, such as “site”. */
  noun: string
  disabled?: boolean
  /**
   * Defaults to `always`. With `hover`, grips appear on hover or focus and stay visible on touch
   * screens.
   */
  handleVisibility?: HandleVisibility
  /** Update `data` with the new order using the supplied indexes. */
  onMove: (from: number, to: number) => void
  labels?: Partial<SortableDataTableLabels>
}

/**
 * Lets users reorder rows by dragging or pressing arrow keys on a `DataTableDragHandle`. On touch
 * screens, drag the grip or hold the row for 250ms.
 */
export function SortableDataTable<TData extends RowData>({
  noun,
  disabled = false,
  handleVisibility = "always",
  onMove,
  labels,
  className,
  ...rest
}: SortableDataTableProps<TData>) {
  const props = { ...rest, className: cn(GUTTER_CLASSES, className) }
  const { data, getRowId, getRowLabel } = props
  const settings: SortableSettings = {
    disabled,
    handleVisibility,
    reorder: labels?.reorder ?? formatReorderLabel,
  }

  function describe(index: number) {
    const row = data[index]
    return row && (getRowLabel?.(row) ?? getRowId(row))
  }

  function renderOverlay(index: number) {
    const row = data[index]
    if (!row) return
    // A row whose label is still blank (a field with no name yet) is named by its id.
    // oxlint-disable-next-line typescript/prefer-nullish-coalescing
    const name = describe(index) || getRowId(row)

    return (
      <DragHandleContext value={{ ...settings, name }}>
        <DataTable
          {...props}
          labels={labels}
          data={[row]}
          aria-label={name}
          layout="list"
          variant="card"
          loading={false}
          message={undefined}
          toolbar={undefined}
          pagination={undefined}
          bulkActions={undefined}
          containerClassName="cursor-grabbing shadow-overlay"
        />
      </DragHandleContext>
    )
  }

  return (
    <SortableList
      ids={data.map(getRowId)}
      layout="list"
      noun={noun}
      describe={describe}
      activator="both"
      disabled={disabled}
      renderOverlay={renderOverlay}
      onMove={onMove}
    >
      <SortableSettingsContext value={settings}>
        <DataTableRowWrapperContext value={SortableRow}>
          <DataTable {...props} labels={labels} />
        </DataTableRowWrapperContext>
      </SortableSettingsContext>
    </SortableList>
  )
}
