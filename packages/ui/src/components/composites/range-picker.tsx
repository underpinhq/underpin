"use client"

import { Fragment, type ReactNode, type Ref } from "react"
import { chevronTurnClasses } from "../../lib/classes"
import { CalendarIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "../../lib/icons"
import { type Shortcut, useShortcuts } from "../../lib/shortcuts"
import { Button } from "../primitives/button"
import { ButtonGroup } from "../primitives/button-group"
import { DisabledReason } from "../primitives/disabled-reason"
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "../primitives/menu"
import { ShortcutKeys } from "../primitives/shortcut-keys"
import { Tooltip } from "../primitives/tooltip"

export interface RangePickerPreset<T extends string | number> {
  /** Must be unique across all preset groups. */
  value: T
  label: string
  /** A single key that selects this preset from anywhere on the page. */
  shortcut?: string
}

export interface RangePickerStep {
  /** Accessible name and label in the shortcuts dialog. */
  label: string
  /** Tooltip naming the destination range. */
  target?: ReactNode
  /** Explains why the step is unavailable at the range boundary. */
  disabledReason?: string
  onStep: () => void
}

export interface RangePickerProps<T extends string | number> {
  /** Use `undefined` for a range outside the presets. */
  value: T | undefined
  /** Defaults to the selected preset's label. Supply a label for custom ranges. */
  label?: ReactNode
  /** Group presets by placing them in separate arrays. */
  presets: RangePickerPreset<T>[][]
  /** Fires even when the selected preset is picked again. */
  onChange: (value: T) => void
  /** Binds the left arrow key. Omit to hide the arrow buttons. */
  previous?: RangePickerStep
  /** Binds the right arrow key. */
  next?: RangePickerStep
  /** Accessible menu name and shortcut group heading. */
  menuLabel?: string
  /** Extra shortcuts listed after the range controls. */
  shortcuts?: Omit<Shortcut, "group">[]
  /** Additional menu rows after the presets. Start each group with a `MenuSeparator`. */
  children?: ReactNode
  onOpenChange?: (open: boolean) => void
  /** Defaults to `md`. Use `sm` in a card header. */
  size?: "sm" | "md"
  /** Anchors a panel to the entire control, including its arrows. */
  ref?: Ref<HTMLDivElement>
  className?: string
}

/** Selects a preset date range with optional controls to step back or forward one period. */
export function RangePicker<T extends string | number>({
  value,
  label,
  presets,
  onChange,
  previous,
  next,
  menuLabel = "Date range",
  shortcuts = [],
  children,
  onOpenChange,
  size = "md",
  ref,
  className,
}: RangePickerProps<T>) {
  function stepBy(step: RangePickerStep) {
    if (!step.disabledReason) step.onStep()
  }

  useShortcuts(
    [
      ...presets.flat().flatMap(preset =>
        preset.shortcut
          ? [
              {
                keys: preset.shortcut.toLowerCase(),
                label: preset.label,
                handler: () => onChange(preset.value),
              },
            ]
          : [],
      ),
      ...(previous
        ? [{ keys: "left", label: previous.label, handler: () => stepBy(previous) }]
        : []),
      ...(next ? [{ keys: "right", label: next.label, handler: () => stepBy(next) }] : []),
      ...shortcuts,
    ].map(shortcut => ({ ...shortcut, group: menuLabel })),
  )

  function arrow(step: RangePickerStep, direction: "previous" | "next") {
    const Icon = direction === "previous" ? ChevronLeftIcon : ChevronRightIcon
    const button = (
      <Button
        variant="secondary"
        size={size}
        prefix={<Icon />}
        aria-label={step.label}
        disabled={!!step.disabledReason}
        onClick={() => stepBy(step)}
      />
    )

    if (step.disabledReason) {
      return <DisabledReason reason={step.disabledReason}>{button}</DisabledReason>
    }

    if (!step.target) return button

    return (
      <Tooltip
        tooltip={
          <>
            {step.target}
            <span className="opacity-60">{direction === "previous" ? "←" : "→"}</span>
          </>
        }
      >
        {button}
      </Tooltip>
    )
  }

  return (
    <ButtonGroup ref={ref} className={className}>
      <Menu onOpenChange={onOpenChange}>
        <MenuTrigger
          render={
            <Button
              variant="secondary"
              size={size}
              prefix={<CalendarIcon />}
              suffix={<ChevronDownIcon className={chevronTurnClasses} />}
              className="flex-1 tabular-nums"
            />
          }
        >
          {label ?? presets.flat().find(preset => preset.value === value)?.label}
        </MenuTrigger>

        <MenuContent label={menuLabel} align="end">
          {presets.map((group, index) => (
            <Fragment key={index}>
              {index > 0 && <MenuSeparator />}

              {/* Use an unmatched value to keep unselected groups controlled. */}
              <MenuRadioGroup value={group.some(preset => preset.value === value) ? value : null}>
                {group.map(preset => (
                  <MenuRadioItem
                    key={preset.value}
                    value={preset.value}
                    closeOnClick
                    shortcut={
                      preset.shortcut && (
                        <ShortcutKeys
                          keys={preset.shortcut}
                          variant="plain"
                          className="pointer-coarse:hidden"
                        />
                      )
                    }
                    onClick={() => onChange(preset.value)}
                  >
                    {preset.label}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </Fragment>
          ))}

          {children}
        </MenuContent>
      </Menu>

      {previous && arrow(previous, "previous")}
      {next && arrow(next, "next")}
    </ButtonGroup>
  )
}
