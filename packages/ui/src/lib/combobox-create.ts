/**
 * The "Create …" option of a combobox: an item that stands for a typed term no option matches.
 * It goes into the root's `items` beside the real ones, so the keyboard reaches it and the
 * filter keeps it, and it leaves the value again through `splitComboboxCreateValue`, which hands
 * the term to whatever creates the record.
 */

/** The option offering to create `create`, the term as typed, trimmed. */
export interface ComboboxCreateOption {
  readonly create: string
}

/** The term a split value asks to create, beside the items already picked. */
export interface ComboboxCreateValue<Item> {
  items: Item[]
  create: string | undefined
}

export function isComboboxCreateOption(value: unknown): value is ComboboxCreateOption {
  return typeof value === "object" && value !== null && "create" in value
}

/**
 * The option that creates the typed term, or `undefined` when the term is blank or an existing
 * label already reads it, ignoring case: "Create “react”" beside a React tag would make a twin.
 */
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

  return { create }
}

/**
 * Splits a multiple combobox's next value into the items picked and the term to create, when
 * the create option is among them. The caller stores the items, then adds the record the term
 * names once it exists.
 */
export function splitComboboxCreateValue<Item>(
  value: readonly (Item | ComboboxCreateOption)[],
): ComboboxCreateValue<Item> {
  const items: Item[] = []
  let create: string | undefined

  for (const entry of value) {
    if (isComboboxCreateOption(entry)) create = entry.create
    else items.push(entry)
  }

  return { items, create }
}

/**
 * The label of an option or of the create option, for the root's `itemToStringLabel`. The
 * create option reads as its term, so the root's filter keeps it while the query matches.
 */
export function withComboboxCreateLabel<Item>(
  getLabel: (item: Item) => string,
): (value: Item | ComboboxCreateOption) => string {
  return value => (isComboboxCreateOption(value) ? value.create : getLabel(value))
}
