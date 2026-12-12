import { HugeiconsIcon, type HugeiconsProps, type IconSvgElement } from "@hugeicons/react"
import { type ComponentType, memo } from "react"

export type IconProps = Omit<HugeiconsProps, "icon" | "altIcon" | "showAlt">
export type IconComponent = ComponentType<IconProps>

/**
 * Creates a decorative icon that inherits the font size. For an icon that conveys meaning on its
 * own, pass `aria-hidden={false}`, `role="img"` and an `aria-label`.
 */
export function icon(def: IconSvgElement, name: string, defaults?: IconProps): IconComponent {
  function Icon(props: IconProps) {
    return (
      <HugeiconsIcon
        icon={def}
        size="1em"
        strokeWidth={1.75}
        aria-hidden={true}
        focusable="false"
        {...defaults}
        {...props}
      />
    )
  }

  Icon.displayName = name

  return memo(Icon)
}
