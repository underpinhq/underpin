// A global symbol avoids collisions with user fields and works across package copies.
const CREATE_OPTION: unique symbol = Symbol.for("@underpin/ui/combobox-create")

const TERM_SEPARATOR = /[,\r\n]+/

/** Include this option in `items` for keyboard navigation. */
export interface ComboboxCreateOption {
  readonly [CREATE_OPTION]: true
  readonly create: string
}

export interface ComboboxCreateValue<Item> {
  items: Item[]
  create: string[]
}

export function isComboboxCreateOption(value: unknown): value is ComboboxCreateOption {
  return typeof value === "object" && value !== null && CREATE_OPTION in value
}

/** Trims the term without checking for an existing label. */
export function createComboboxCreateOption(term: string): ComboboxCreateOption {
  return { [CREATE_OPTION]: true, create: term.trim() }
}

/** Returns `undefined` for blank terms or existing labels, ignoring case. */
export function findComboboxCreateOption(
  query: string,
  labels: Iterable<string>,
): ComboboxCreateOption | undefined {
  const create = query.trim()
  if (!create) return

  const term = create.toLocaleLowerCase()
  for (const label of labels) {
    if (label.trim().toLocaleLowerCase() === term) return
  }

  return createComboboxCreateOption(create)
}

/** Separates selected items from new terms. A paste can add several terms at once. */
export function splitComboboxCreateValue<Item>(
  value: readonly (Item | ComboboxCreateOption)[],
): ComboboxCreateValue<Item> {
  const items: Item[] = []
  const create: string[] = []

  for (const entry of value) {
    if (isComboboxCreateOption(entry)) create.push(entry.create)
    else items.push(entry)
  }

  return { items, create }
}

/** Splits on commas and line breaks, trims each term and drops blanks. */
export function splitComboboxTerms(text: string) {
  return text
    .split(TERM_SEPARATOR)
    .map(term => term.trim())
    .filter(Boolean)
}

/** Use for `itemToStringLabel` so filtering keeps the create option when its term matches. */
export function withComboboxCreateLabel<Item>(
  getLabel: (item: Item) => string,
): (value: Item | ComboboxCreateOption) => string {
  return value => (isComboboxCreateOption(value) ? value.create : getLabel(value))
}
