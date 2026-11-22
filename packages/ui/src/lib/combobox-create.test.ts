import { describe, expect, test } from "bun:test"
import {
  findComboboxCreateOption,
  isComboboxCreateOption,
  splitComboboxCreateValue,
  withComboboxCreateLabel,
} from "./combobox-create"

describe("findComboboxCreateOption", () => {
  test("offers the trimmed term nothing reads", () => {
    expect(findComboboxCreateOption("  Svelte ", ["React", "Vue"])).toEqual({ create: "Svelte" })
  })

  test("offers nothing for a blank term", () => {
    expect(findComboboxCreateOption("   ", ["React"])).toBeUndefined()
  })

  test("offers nothing when a label reads the term in another case", () => {
    expect(findComboboxCreateOption("react", ["React", "Vue"])).toBeUndefined()
  })

  test("still offers a term that is only part of a label", () => {
    expect(findComboboxCreateOption("Rea", ["React"])).toEqual({ create: "Rea" })
  })
})

describe("splitComboboxCreateValue", () => {
  test("parts the picked items from the term to create", () => {
    const react = { id: "1", name: "React" }

    expect(splitComboboxCreateValue([react, { create: "Svelte" }])).toEqual({
      items: [react],
      create: "Svelte",
    })
  })

  test("has no term when the value holds only items", () => {
    expect(splitComboboxCreateValue(["a", "b"])).toEqual({ items: ["a", "b"], create: undefined })
  })
})

describe("withComboboxCreateLabel", () => {
  test("reads an item through the getter and the create option as its term", () => {
    const label = withComboboxCreateLabel((tag: { name: string }) => tag.name)

    expect(label({ name: "React" })).toBe("React")
    expect(label({ create: "Svelte" })).toBe("Svelte")
  })
})

test("isComboboxCreateOption tells the create option from an item", () => {
  expect(isComboboxCreateOption({ create: "Svelte" })).toBe(true)
  expect(isComboboxCreateOption({ name: "React" })).toBe(false)
  expect(isComboboxCreateOption(null)).toBe(false)
  expect(isComboboxCreateOption("Svelte")).toBe(false)
})
