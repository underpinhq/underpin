// Only the SVG takes a default size. A caller's own size class wins over :where().
export const buttonIconSizes = {
  xs: "[:where(svg&)]:size-3",
  sm: "[:where(svg&)]:size-3.5",
  md: "[:where(svg&)]:size-3.5",
  lg: "[:where(svg&)]:size-4",
} as const
