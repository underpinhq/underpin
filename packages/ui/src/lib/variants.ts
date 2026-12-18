import { cnMerge, createTV, type CnOptions } from "tailwind-variants/config"

/*
 * Both helpers need the theme's text sizes, shadows (including the old names) and the `control`
 * spacing. Otherwise they treat them as colours or unknown classes, and keep a shadow beside
 * `shadow-none` or `h-control` beside `h-7`.
 */
export const MERGE_CONFIG = {
  extend: {
    theme: {
      text: ["2xs", "control", "copy", "figure"],
      spacing: ["control"],
      shadow: [
        "resting",
        "raised",
        "overlay",
        "well",
        "knob",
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

const config = { twMergeConfig: MERGE_CONFIG }

export function cn(...inputs: CnOptions) {
  // Pass the list intact so cnMerge skips a lone zero instead of adding the class "0".
  return cnMerge(inputs)(config)
}

export const variants = /* @__PURE__ */ createTV(config)
export type { VariantProps } from "tailwind-variants"
