import type { CnFunction } from "cn"
import { createCn } from "cn/config"
import { createTV } from "tailwind-variants/config"

/*
 * Both merge engines need the theme's text sizes and shadows, including the old names.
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

// Both factories return functions with private state. Bundlers can drop either unused call.
export const cn: CnFunction = /* @__PURE__ */ createCn(MERGE_CONFIG)
export const variants = /* @__PURE__ */ createTV({ twMergeConfig: MERGE_CONFIG })
export type { VariantProps } from "tailwind-variants"
