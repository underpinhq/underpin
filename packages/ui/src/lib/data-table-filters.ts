import { formatCount, formatNumber } from "@underpin/utils"
import type { DataTableState } from "./data-table-types"

export interface DataTableCountQuery<View extends string> {
  data?: { total: number; counts?: Partial<Record<View | "all", number>> }
  /** TanStack Query's timestamp for the last successful data update. */
  dataUpdatedAt?: number
  isPlaceholderData: boolean
}

export function getTableFilterState({ search, filters }: DataTableState) {
  const searched = !!search?.trim()
  const isFiltered = searched || Object.values(filters ?? {}).some(values => values.length > 0)
  return { searched, isFiltered }
}

export function formatTableCountLabel<View extends string>(
  state: DataTableState,
  data: NonNullable<DataTableCountQuery<View>["data"]>,
) {
  const { isFiltered } = getTableFilterState(state)
  const total = data.counts?.all ?? data.total
  return isFiltered ? formatCount(total, "match", "matches") : formatNumber(total)
}
