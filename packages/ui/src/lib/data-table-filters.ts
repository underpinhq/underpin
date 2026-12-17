import type { DataTableState } from "./data-table-types"

export function getTableFilterState({ search, filters }: DataTableState) {
  const searched = !!search?.trim()
  const isFiltered = searched || Object.values(filters ?? {}).some(values => values.length > 0)
  return { searched, isFiltered }
}
