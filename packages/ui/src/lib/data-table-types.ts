// Keep these types independent of React Table so router adapters can import them directly.

export interface DataTableSort {
  id: string
  desc: boolean
}

export interface DataTableState {
  /** Starts at 1. Omit for infinite scrolling. */
  page?: number
  perPage?: number
  /** Omit for server order without a sort indicator. */
  sort?: DataTableSort
  search?: string
  filters?: Record<string, string[]>
}

export interface DataTableChangeOptions {
  /** Replace the current history entry when the table corrects an invalid page. */
  replace: boolean
}
