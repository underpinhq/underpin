import { cn } from "./variants"

// The renderer takes pixels. The skeleton also accepts a Tailwind height override.
export const PLOT_HEIGHT = 256
export const plotHeightClass = "h-64"
export const plotPlaceholderClasses = cn("flex", plotHeightClass, "items-center justify-center")
