// A 2px inset on every side, with 6px between the text and the action. The button's
// hit area can reach the field edge on touch screens without changing its visible box.
const position =
  "absolute inset-y-0 end-0.5 my-auto pointer-coarse:before:absolute pointer-coarse:before:-inset-0.5"

// The touch size also overrides CopyButton's 40px standalone target.
export const inputAction = {
  sm: { padding: "pe-8", size: "xs", className: `${position} rounded-sm pointer-coarse:size-6` },
  md: { padding: "pe-9", size: "sm", className: `${position} rounded-sm pointer-coarse:size-7` },
  lg: { padding: "pe-10", size: "md", className: `${position} rounded-md pointer-coarse:size-8` },
} as const
