/** Fits the widest cell, including the header. The minimum width reserves room while loading. */
export function figureColumn(floor: string) {
  return `minmax(${floor},max-content)`
}

/**
 * Fits the longest label up to `cap`. Use {@link labelShareColumn} to keep the width stable while
 * loading.
 */
export function labelColumn(cap = "12rem") {
  return `fit-content(${cap})`
}

/** Fits the widest cell and takes a share of the remaining space alongside {@link nameColumn}. */
export function shareColumn(share = 1) {
  return `minmax(max-content,${share}fr)`
}

/** Reserves `floor` plus a share of spare width, independent of the label length. */
export function labelShareColumn(floor: string, share = 1) {
  return `minmax(${floor},${share}fr)`
}

/** Gives names three shares of the spare width by default. */
export function nameColumn(share = 3) {
  return `minmax(0,${share}fr)`
}
