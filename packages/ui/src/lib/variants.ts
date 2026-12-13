import type { CnFunction } from "cn"
import { createCn, createTwMerge, fromTheme, validators } from "cn/config"
import { tv, type TVLite } from "tailwind-variants/lite"

/*
 * Both helpers need the theme's text sizes and shadows, including the old names.
 * Otherwise they treat them as colours and keep a shadow beside `shadow-none`.
 */
export const MERGE_CONFIG = {
  extend: {
    theme: {
      text: ["2xs", "control", "copy", "figure"],
      shadow: [
        "resting",
        "raised",
        "overlay",
        "well",
        "drawer",
        "control",
        "card",
        "card-hover",
        "tooltip",
        "popup",
        "modal",
      ],
    },
  },
}

function createVariants(): TVLite {
  // cn treats every unlabelled bracketed font value as a weight. In variants,
  // only numbers set the weight so changing the family keeps the weight intact.
  const weights = [
    fromTheme("font-weight"),
    validators.isArbitraryVariableWeight,
    validators.isArbitraryNumber,
    (value: string) => /^\[weight:.+\]$/.test(value),
  ]
  const families = [
    validators.isArbitraryVariableFamilyName,
    validators.isArbitraryFamilyName,
    (value: string) => /^\[(?!\w[\w-]*:).+\]$/.test(value),
    fromTheme("font"),
  ]
  const merge = createTwMerge({
    ...MERGE_CONFIG,
    override: {
      classGroups: {
        "font-weight": [{ font: weights }],
        "font-family": [{ font: families }],
      },
    },
  })

  // Lite needs a function even when the caller explicitly enables merging.
  return (options, { twMerge = true } = {}) =>
    tv(options, { twMerge: twMerge === true ? merge : twMerge })
}

// Each factory keeps its state local to the function it returns.
export const cn: CnFunction = /* @__PURE__ */ createCn(MERGE_CONFIG)
export const variants = /* @__PURE__ */ createVariants()
export type { VariantProps } from "tailwind-variants"
