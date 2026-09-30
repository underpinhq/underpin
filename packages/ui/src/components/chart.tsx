"use client"

import type { ComponentProps, ComponentType, CSSProperties, ReactNode } from "react"
import { createContext, use, useId, useMemo } from "react"
import { ResponsiveContainer, Tooltip } from "recharts"
import type { TooltipContentProps } from "recharts"
import { tooltipRuleClasses } from "../lib/classes"
import { cn } from "../lib/variants"
import { type TooltipFigure, TooltipFigures, TooltipPanel } from "./tooltip"

export type ChartIndicator = "line" | "dot" | "dashed" | "outline"

export type ChartConfig = Record<
  string,
  {
    label?: ReactNode
    icon?: ComponentType
    /** This series' swatch, over the tooltip's own `indicator`. */
    indicator?: ChartIndicator
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: { light: string; dark: string } }
  )
>

interface ChartContextProps {
  config: ChartConfig
}

const ChartContext = createContext<ChartContextProps | null>(null)

function useChart() {
  const context = use(ChartContext)

  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />")
  }

  return context
}

interface ChartContainerProps extends ComponentProps<"div"> {
  config: ChartConfig
  children: ComponentProps<typeof ResponsiveContainer>["children"]
}

function ChartContainer({ id, className, children, config, ...props }: ChartContainerProps) {
  const uniqueId = useId()
  const chartId = `chart-${id ?? uniqueId.replace(/:/g, "")}`

  return (
    <ChartContext value={{ config }}>
      <div
        data-chart={chartId}
        className={cn(
          "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-foreground/25 [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-none [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-sector]:outline-none [&_.recharts-surface]:outline-none [&_[class*='recharts-zIndex-layer']]:outline-none",
          className,
        )}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    </ChartContext>
  )
}

/**
 * Publishes each series color as a `--color-<key>` custom property on the chart. One block, no
 * theme selectors: a `theme` entry becomes a `light-dark()` pair, resolved by `color-scheme`.
 */
interface ChartStyleProps {
  id: string
  config: ChartConfig
}

function ChartStyle({ id, config }: ChartStyleProps) {
  const colorConfig = Object.entries(config).filter(([, config]) => config.theme || config.color)

  if (!colorConfig.length) {
    return null
  }

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: `[data-chart=${id}] {
${colorConfig
  .map(([key, itemConfig]) => {
    const color = itemConfig.theme
      ? `light-dark(${itemConfig.theme.light}, ${itemConfig.theme.dark})`
      : itemConfig.color

    return `  --color-${key}: ${color};`
  })
  .join("\n")}
}`,
      }}
    />
  )
}

/** The entry of `config` a tooltip row belongs to, read off the row's key or its own payload. */
function getPayloadConfigFromPayload(config: ChartConfig, payload: unknown, key: string) {
  if (typeof payload !== "object" || payload === null) {
    return undefined
  }

  const payloadPayload =
    "payload" in payload && typeof payload.payload === "object" && payload.payload !== null
      ? payload.payload
      : undefined

  let configLabelKey: string = key

  if (key in payload && typeof payload[key as keyof typeof payload] === "string") {
    configLabelKey = payload[key as keyof typeof payload] as string
  } else if (
    payloadPayload &&
    key in payloadPayload &&
    typeof payloadPayload[key as keyof typeof payloadPayload] === "string"
  ) {
    configLabelKey = payloadPayload[key as keyof typeof payloadPayload] as string
  }

  return configLabelKey in config ? config[configLabelKey] : config[key as keyof typeof config]
}

const ChartTooltip = Tooltip

// recharts injects the payload props at render time, so they are optional to the caller.
type ChartTooltipContentProps = Partial<TooltipContentProps> &
  ComponentProps<"div"> & {
    hideLabel?: boolean
    hideIndicator?: boolean
    indicator?: ChartIndicator
    nameKey?: string
    labelKey?: string
    /**
     * More figures of the same point that no series draws (a bucket's sessions beside its
     * visitors), under a hairline so they read as context rather than as a series.
     */
    details?: TooltipFigure[]
    /**
     * Extra content under the figures, on its own hairline-separated row (a point's notes).
     */
    footer?: ReactNode
  }

function ChartTooltipContent({
  active,
  payload,
  className,
  indicator = "dot",
  hideLabel = false,
  hideIndicator = false,
  label,
  labelFormatter,
  labelClassName,
  formatter,
  itemSorter,
  color,
  nameKey,
  labelKey,
  details,
  footer,
}: ChartTooltipContentProps) {
  const { config } = useChart()

  const tooltipLabel = useMemo(() => {
    if (hideLabel || !payload?.length) {
      return null
    }

    const [item] = payload
    const key = String(labelKey ?? item?.dataKey ?? item?.name ?? "value")
    const itemConfig = getPayloadConfigFromPayload(config, item, key)
    const value =
      !labelKey && typeof label === "string"
        ? (config[label as keyof typeof config]?.label ?? label)
        : itemConfig?.label

    if (labelFormatter) {
      return (
        <div className={cn("font-medium", labelClassName)}>{labelFormatter(value, payload)}</div>
      )
    }

    if (!value) {
      return null
    }

    return <div className={cn("font-medium", labelClassName)}>{value}</div>
  }, [label, labelFormatter, payload, hideLabel, labelClassName, config, labelKey])

  if (!active || !payload?.length) {
    return null
  }

  const nestLabel = payload.length === 1 && indicator !== "dot"
  // recharts applies `itemSorter` inside its own default tooltip only: hand `Tooltip` a
  // `content` of your own and the prop rides along in props, unused, while the rows come out
  // in whatever order the series registered — which differs between a cold load, a
  // client-side navigation and a series toggled on at runtime. Only the function form is
  // honoured here; recharts also takes a key name, which nothing in this package passes.
  const items =
    typeof itemSorter === "function"
      ? [...payload].sort((a, b) => Number(itemSorter(a) ?? 0) - Number(itemSorter(b) ?? 0))
      : payload

  return (
    <TooltipPanel variant="rich" className={className}>
      {/* The same composition a row's tooltip uses, from the same component: a heading over
          labelled figures. A chart point and a breakdown row are the same kind of report, and
          two tooltips side by side that differ in their spacing read as an accident. */}
      <TooltipFigures
        title={nestLabel ? undefined : tooltipLabel}
        figures={items.map((item, index) => {
          const key = String(nameKey ?? item.name ?? item.dataKey ?? "value")
          // A series named for display (`name="Revenue"`) is still configured under its key.
          const itemConfig =
            getPayloadConfigFromPayload(config, item, key) ?? config[String(item.dataKey)]
          // The series' declared colour first: a fill can be a pattern url, which no swatch
          // can show, and the config then says what the swatch should be.
          const indicatorColor = color ?? itemConfig?.color ?? item.payload.fill ?? item.color
          const swatch = itemConfig?.indicator ?? indicator
          // A `formatter` supplies the figure alone; the series' own name labels it, so the
          // two land in the grid's two columns rather than the formatter laying out a row.
          return {
            label: (
              <span className="flex items-center gap-1.5">
                {itemConfig?.icon ? (
                  <itemConfig.icon />
                ) : (
                  !hideIndicator && (
                    <span
                      className={cn("shrink-0 rounded-[2px] bg-(--color-bg)", {
                        "size-2.5": swatch === "dot",
                        "h-2.5 w-1": swatch === "line",
                        "h-2.5 w-0 border-(--color-bg) border-[1.5px] border-dashed bg-transparent":
                          swatch === "dashed",
                        "size-2.5 border-(--color-bg) border border-dashed bg-transparent":
                          swatch === "outline",
                      })}
                      style={{ "--color-bg": indicatorColor } as CSSProperties}
                    />
                  )
                )}
                {itemConfig?.label ?? item.name}
              </span>
            ),
            value:
              formatter && item?.value !== undefined && item.name
                ? formatter(item.value, item.name, item, index, item.payload)
                : item.value?.toLocaleString(),
          }
        })}
      />

      {/* 8px either side of the rule, like the footer's: `pt-0.5` plus the 6px the figures
          keep above themselves. */}
      {!!details?.length && (
        <div className={cn("mt-2 border-t pt-0.5", tooltipRuleClasses)}>
          <TooltipFigures figures={details} />
        </div>
      )}

      {/* `empty:hidden` so a footer that renders nothing (a point with no notes and no hint)
          leaves no stray rule behind: the element is truthy, its output isn't. */}
      {footer && (
        <div className={cn("mt-2 border-t pt-2 empty:hidden", tooltipRuleClasses)}>{footer}</div>
      )}
    </TooltipPanel>
  )
}

export { ChartContainer, ChartTooltip, ChartTooltipContent }
