/**
 * Grid tracks for the columns of a `Table` or a `DataTable`. A table's rows are subgrids of one
 * grid, so a content-sized track is as wide as its widest cell in the table, the column's name
 * included.
 */

/**
 * A figure, a date or a short state ("Renews in 20 days"): at least `floor` wide, and as wide as
 * its widest cell past that, so it never wraps or truncates. The floor holds the column still
 * while the skeleton rows load.
 */
export function figureColumn(floor: string) {
  return `minmax(${floor},max-content)`
}

/**
 * A short label, such as a plan or a status: as wide as its longest value up to `cap`, where it
 * truncates, so a column of short values gives its room back to the name column.
 */
export function labelColumn(cap = "12rem") {
  return `fit-content(${cap})`
}
