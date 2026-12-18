"use client"

import { type ComponentType, createContext, type ReactNode } from "react"
import type { TableRowProps } from "../components/composites/table"

// A wrapper lets sortable tables add drag behaviour without loading it in every table.

export interface DataTableRowWrapperProps {
  rowId: string
  /** Accessible row name from `getRowLabel`. */
  label: string
  children: (props: Partial<TableRowProps>) => ReactNode
}

/** The wrapper around each row of the `DataTable` inside it. Keep the component stable. */
export const DataTableRowWrapperContext = createContext<
  ComponentType<DataTableRowWrapperProps> | undefined
>(undefined)
