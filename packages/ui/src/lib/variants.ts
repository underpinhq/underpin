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

export const cn: CnFunction = createCn(MERGE_CONFIG)
export const variants = createTV({ twMergeConfig: MERGE_CONFIG })
export type { VariantProps } from "tailwind-variants"
