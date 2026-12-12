import { cn } from "./variants"

export function mergeClassName<State>(
  className: string | ((state: State) => string | undefined) | undefined,
  ...defaults: Parameters<typeof cn>
) {
  return typeof className === "function"
    ? (state: State) => cn(defaults, className(state))
    : cn(defaults, className)
}
