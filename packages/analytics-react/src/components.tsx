import { createElement, type ReactNode, useState } from "react"
import { LINE_GLYPHS, OS_MARKS } from "./generated/glyphs.js"
import { useBrowserLogo, useFlag } from "./images.js"
import { DEVICE_TYPES, findOsMark } from "./names.js"

interface IconProps {
  /** Width in pixels (default 16). Icons are square except for 4:3 flags. */
  size?: number
  className?: string
  /** Accessible name. Omit for decorative icons beside a visible label. */
  title?: string
}

interface FallbackProps {
  /** Replaces the default glyph when the image is unavailable. */
  fallback?: ReactNode
}

function getAccessibilityProps(title: string | undefined) {
  return title ? { role: "img", "aria-label": title } : { "aria-hidden": true }
}

// React expects camelCase for Lucide's kebab-case SVG attributes.
function toReactAttributes(attributes: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(attributes).map(([key, value]) => [
      key.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase()),
      value,
    ]),
  )
}

interface LineGlyphProps extends IconProps {
  name: string
}

function LineGlyph({ name, size = 16, className, title }: LineGlyphProps) {
  const elements = LINE_GLYPHS[name] ?? []

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...getAccessibilityProps(title)}
    >
      {elements.map(({ tag, attributes }, index) =>
        createElement(tag, { key: index, ...toReactAttributes(attributes) }),
      )}
    </svg>
  )
}

interface PlaceholderProps {
  width: number
  height: number
  className?: string
  title?: string
}

// Reserve space and keep the accessible name while the image loads.
function Placeholder({ width, height, className, title }: PlaceholderProps) {
  return (
    <span
      style={{ display: "inline-block", width, height }}
      className={className}
      {...getAccessibilityProps(title)}
    />
  )
}

interface DataImageProps extends PlaceholderProps {
  src: string
  onError?: () => void
}

function DataImage({ src, width, height, className, title, onError }: DataImageProps) {
  return (
    <img
      src={src}
      alt={title ?? ""}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      className={className}
      onError={onError}
    />
  )
}

export interface BrowserIconProps extends IconProps, FallbackProps {
  /** Browser name from `parseUserAgent`, such as "Mobile Safari". */
  name: string | null | undefined
}

/** Loads the logo on demand, with a browser window glyph as the fallback. */
export function BrowserIcon({
  name,
  size = 16,
  className,
  title,
  fallback,
}: BrowserIconProps): ReactNode {
  const logo = useBrowserLogo(name)

  if (logo === undefined) {
    return <Placeholder width={size} height={size} className={className} title={title} />
  }

  if (logo) {
    return <DataImage src={logo} width={size} height={size} className={className} title={title} />
  }

  return fallback ?? <LineGlyph name="browser" size={size} className={className} title={title} />
}

export interface OsIconProps extends IconProps, FallbackProps {
  /** Operating system from `parseUserAgent`, such as "macOS". */
  name: string | null | undefined
}

/** Draws the mark in the current text color. Unknown systems get a desktop glyph. */
export function OsIcon({ name, size = 16, className, title, fallback }: OsIconProps): ReactNode {
  const mark = name ? findOsMark(name) : undefined
  const paths = mark ? OS_MARKS[mark] : undefined

  if (!paths) {
    return fallback ?? <LineGlyph name="desktop" size={size} className={className} title={title} />
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      className={className}
      {...getAccessibilityProps(title)}
    >
      {paths.map(path => (
        <path key={path} d={path} />
      ))}
    </svg>
  )
}

export interface DeviceIconProps extends IconProps {
  /** Device type from `parseUserAgent`, such as "tablet". */
  type: string | null | undefined
}

/** Draws in the current text color. Embedded and unknown devices use the desktop glyph. */
export function DeviceIcon({ type, size = 16, className, title }: DeviceIconProps): ReactNode {
  const name = type && DEVICE_TYPES.includes(type) && type !== "embedded" ? type : "desktop"

  return <LineGlyph name={name} size={size} className={className} title={title} />
}

export interface FlagProps extends IconProps, FallbackProps {
  /** ISO 3166-1 alpha-2 code in either case. Leave empty for an unknown country. */
  code: string | null | undefined
}

/** Loads a 4:3 flag on demand. Missing or unknown codes get a globe. */
export function Flag({ code, size = 16, className, title, fallback }: FlagProps): ReactNode {
  const flag = useFlag(code)
  const height = Math.round((size * 3) / 4)

  if (flag === undefined) {
    return <Placeholder width={size} height={height} className={className} title={title} />
  }

  if (flag) {
    return <DataImage src={flag} width={size} height={height} className={className} title={title} />
  }

  return fallback ?? <LineGlyph name="globe" size={size} className={className} title={title} />
}

export interface FaviconProps extends IconProps, FallbackProps {
  /** Required even for a fixed `src`. Pass a hostname such as "example.com". */
  domain: string | null | undefined
  /**
   * Serve icons from your own endpoint with `@underpin/favicon`, for example
   * ``domain => `/api/favicon/${domain}` ``. `Favicon` never builds a third-party URL.
   */
  src: string | ((domain: string) => string)
}

function getFaviconUrl(domain: string | null | undefined, src: FaviconProps["src"]): string {
  if (!domain) {
    return ""
  }

  return typeof src === "function" ? src(domain) : src
}

/** Shows a globe if the domain or URL is empty or the favicon fails to load. */
export function Favicon({
  domain,
  src,
  size = 16,
  className,
  title,
  fallback,
}: FaviconProps): ReactNode {
  const url = getFaviconUrl(domain, src)
  const [failedUrl, setFailedUrl] = useState<string>()

  if (!url || failedUrl === url) {
    return fallback ?? <LineGlyph name="globe" size={size} className={className} title={title} />
  }

  return (
    <DataImage
      src={url}
      width={size}
      height={size}
      className={className}
      title={title}
      onError={() => setFailedUrl(url)}
    />
  )
}
