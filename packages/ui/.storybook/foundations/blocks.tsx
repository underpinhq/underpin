import type { ReactNode } from "react"
import { CopyButton } from "../../src/components/composites/copy-button"
import { Badge } from "../../src/components/primitives/badge"
import { Switch } from "../../src/components/primitives/switch"
import { THEMES, type Theme } from "../../src/lib/color"
import { cn } from "../../src/lib/variants"
import { formatPercent } from "../fixtures"
import {
  type ColorToken,
  GRAY_STEPS,
  ROLES,
  SEMANTIC_GROUPS,
  TOKENS,
  toBoxShadow,
  toShortName,
} from "./tokens"

/*
 * The blocks the foundations pages render. Every name, value and description comes from
 * `src/tokens.json`, and every swatch is painted with the live CSS variable, so the Theme panel
 * and a token change both show here.
 */

const SAMPLE = "Sites, visitors and plans"

/** A token's name, with a button that copies what a stylesheet writes: `var(--color-ink)`. */
function TokenName({ name, css }: { name: string; css: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <code className="font-mono text-2xs text-ink">{toShortName(name)}</code>
      <CopyButton
        value={css}
        tooltip={`Copy ${css}`}
        aria-label={`Copy ${css}`}
        variant="ghost"
        size="xs"
      />
    </span>
  )
}

/** A description from the stylesheet's comments, with its `code` spans set in mono. */
function Prose({ text }: { text: string }) {
  return (
    <p className="max-w-2xl text-copy text-ink-muted">
      {text.split("`").map((part, index) =>
        index % 2 === 1 ? (
          <code key={`${index}-${part}`} className="font-mono text-2xs text-ink-secondary">
            {part}
          </code>
        ) : (
          part
        ),
      )}
    </p>
  )
}

interface SectionProps {
  title: string
  description?: string
  children: ReactNode
}

function Section({ title, description, children }: SectionProps) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-medium text-ink">{title}</h3>
        {description && <Prose text={description} />}
      </div>
      {children}
    </section>
  )
}

/** A frame of the page in one theme, whatever the toolbar picks, so both sit side by side. */
interface ThemeFrameProps {
  theme: Theme
  className?: string
  children: ReactNode
}

function ThemeFrame({ theme, className, children }: ThemeFrameProps) {
  return (
    <div data-theme={theme} className={cn("bg-canvas text-ink", className)}>
      {children}
    </div>
  )
}

interface PaintProps {
  token: ColorToken
  theme: Theme
}

/**
 * The token's default value in one theme, from `tokens.json`, with its opacity when it has one.
 * It stays the default while the swatch beside it follows the Theme panel.
 */
function PaintValue({ token, theme }: PaintProps) {
  const { hex, alpha } = token[theme]
  return (
    <span className="font-mono text-2xs text-ink-muted tabular-nums">
      {hex}
      {alpha < 1 && ` ${formatPercent(alpha)}`}
    </span>
  )
}

function Swatch({ token, theme }: PaintProps) {
  return (
    <ThemeFrame theme={theme} className="flex items-center gap-3 px-3 py-2">
      <span
        data-swatch={token.name}
        className="size-8 shrink-0 rounded-md border border-edge-subtle"
        style={{ background: token.css }}
      />
      <PaintValue token={token} theme={theme} />
    </ThemeFrame>
  )
}

/** A table of colour tokens: the name, what it points at, then its swatch in each theme. */
function ColorTable({ tokens }: { tokens: ColorToken[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-surface shadow-resting">
      <table className="w-full min-w-xl border-collapse text-left text-copy">
        <thead>
          <tr className="border-b text-2xs text-ink-muted">
            <th className="px-3 py-2 font-medium">Token</th>
            <th className="px-3 py-2 font-medium">Alias</th>
            {THEMES.map(theme => (
              <th key={theme} className="w-56 px-3 py-2 font-medium">
                <span className="capitalize">{theme}</span>, default value
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tokens.map(token => (
            <tr key={token.name} className="border-b last:border-b-0">
              <td className="px-3 py-1 align-middle">
                <TokenName name={token.name} css={token.css} />
              </td>
              <td className="px-3 py-1 font-mono text-2xs text-ink-muted">
                {token.alias ? toShortName(token.alias) : "–"}
              </td>
              {THEMES.map(theme => (
                <td key={theme} className="p-0">
                  <Swatch token={token} theme={theme} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Every colour token a component uses, other than the coloured roles, grouped by its job. */
export function SemanticColors() {
  return (
    <div className="flex flex-col gap-8">
      {SEMANTIC_GROUPS.map(group => (
        <Section
          key={group.tokens[0]?.name}
          title={group.tokens.map(token => toShortName(token.name)).join(", ")}
          description={group.description}
        >
          <ColorTable tokens={group.tokens} />
        </Section>
      ))}
    </div>
  )
}

/** One coloured role in one theme: its solid with the `-on` label, and its tint with its ink. */
function RolePreview({ name, theme }: { name: string; theme: Theme }) {
  return (
    <ThemeFrame theme={theme} className="flex flex-wrap items-center gap-2 rounded-lg p-3">
      <span
        className="rounded-md px-2.5 py-1 text-control font-medium"
        style={{ background: `var(--color-${name})`, color: `var(--color-${name}-on)` }}
      >
        Text on the solid
      </span>
      <span
        className="rounded-md border px-2.5 py-1 text-control font-medium"
        style={{
          background: `var(--color-${name}-subtle)`,
          borderColor: `var(--color-${name}-edge)`,
          color: `var(--color-${name}-ink)`,
        }}
      >
        Ink on the tint
      </span>
    </ThemeFrame>
  )
}

/** Brand and the states, each with its solid, `-ink`, `-subtle`, `-edge` and `-on`. */
export function RoleColors() {
  return (
    <div className="flex flex-col gap-8">
      {ROLES.map(role => (
        <Section key={role.name} title={role.name} description={role.description}>
          <div className="grid gap-2 sm:grid-cols-2">
            {THEMES.map(theme => (
              <RolePreview key={theme} name={role.name} theme={theme} />
            ))}
          </div>
          <ColorTable tokens={role.tokens} />
        </Section>
      ))}
    </div>
  )
}

/** The twelve gray steps, which the neutral tokens point at and components never use. */
export function GrayRamp() {
  const description = GRAY_STEPS[0]?.description

  return (
    <Section title="Gray ramp" description={description}>
      <div>
        <Badge tone="warning" variant="soft">
          Avoid in components: use the token that names the job
        </Badge>
      </div>
      <ColorTable tokens={GRAY_STEPS} />
    </Section>
  )
}

interface SpecimenRowProps {
  name: string
  css: string
  /** The token's value as `tokens.json` gives it, such as `13/18px`. */
  meta: string
  children: ReactNode
}

function SpecimenRow({ name, css, meta, children }: SpecimenRowProps) {
  return (
    <div className="grid grid-cols-[10rem_7rem_1fr] items-center gap-4 border-b py-3 last:border-b-0">
      <TokenName name={name} css={css} />
      <span className="font-mono text-2xs text-ink-muted tabular-nums">{meta}</span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

/** The type scale: each size with the line height it carries. */
export function TextStyles() {
  return (
    <div className="flex flex-col">
      {TOKENS.text.map(token => (
        <SpecimenRow
          key={token.name}
          name={token.name}
          css={token.css}
          meta={`${token.size}/${token.lineHeight}px`}
        >
          <p
            data-specimen={token.name}
            className="truncate text-ink"
            style={{ fontSize: `${token.size}px`, lineHeight: `${token.lineHeight}px` }}
          >
            {SAMPLE}
          </p>
        </SpecimenRow>
      ))}
    </div>
  )
}

/** The type families, by the name `tokens.json` gives them, each set in its own face. */
export function FontFamilies() {
  return (
    <div className="flex flex-col">
      {Object.entries(TOKENS.fonts).map(([key, family]) => (
        <SpecimenRow key={key} name={`font/${key}`} css={`var(--font-${key})`} meta={family}>
          <p className="truncate text-xl text-ink" style={{ fontFamily: `var(--font-${key})` }}>
            {SAMPLE}
          </p>
        </SpecimenRow>
      ))}
    </div>
  )
}

/** Letter spacing, each value on a headline-sized sample. */
export function Tracking() {
  return (
    <div className="flex flex-col">
      {TOKENS.tracking.map(token => (
        <SpecimenRow key={token.name} name={token.name} css={token.css} meta={`${token.value}em`}>
          <p
            data-specimen={token.name}
            className="truncate text-2xl text-ink"
            style={{ letterSpacing: `${token.value}em` }}
          >
            {SAMPLE}
          </p>
        </SpecimenRow>
      ))}
    </div>
  )
}

/** The spacing steps the library draws with, each as a bar of its length. */
export function Spacing() {
  return (
    <div className="flex flex-col">
      {TOKENS.spacing.map(token => (
        <SpecimenRow key={token.name} name={token.name} css={token.css} meta={`${token.value}px`}>
          <span
            data-specimen={token.name}
            className="block h-4 rounded-xs bg-brand"
            style={{ width: `${token.value}px` }}
          />
        </SpecimenRow>
      ))}
    </div>
  )
}

/** The corner radii, each on a card-sized box. */
export function Radius() {
  return (
    <div className="flex flex-wrap gap-6">
      {TOKENS.radius.map(token => (
        <div key={token.name} className="flex flex-col items-start gap-2">
          <span
            data-specimen={token.name}
            className="size-20 border border-edge-strong bg-surface"
            style={{ borderRadius: `${token.value}px` }}
          />
          <TokenName name={token.name} css={token.css} />
          <span className="font-mono text-2xs text-ink-muted tabular-nums">{token.value}px</span>
        </div>
      ))}
    </div>
  )
}

type ShadowToken = (typeof TOKENS.shadows)[number]

function ShadowSample({ token }: { token: ShadowToken }) {
  const shadow = { boxShadow: toBoxShadow(token) }

  if (token.name === "shadow/well") {
    return (
      <div className="flex h-24 items-center justify-center rounded-lg border bg-surface">
        <Switch aria-label="Sample setting" data-specimen={token.name} />
      </div>
    )
  }

  if (token.name === "shadow/knob") {
    return (
      <div className="flex h-24 items-center justify-center rounded-lg border bg-surface">
        <div className="flex h-5 w-9 justify-end rounded-full bg-brand/80 p-0.5">
          <div
            data-specimen={token.name}
            className="size-4 rounded-full bg-knob-on"
            style={shadow}
          />
        </div>
      </div>
    )
  }

  if (token.name === "shadow/drawer") {
    return (
      <div className="flex h-24 justify-end overflow-hidden rounded-lg border bg-canvas">
        <div
          data-specimen={token.name}
          className="w-3/5 border-l border-edge-subtle bg-surface p-4 text-copy font-medium"
          style={shadow}
        >
          Side panel
        </div>
      </div>
    )
  }

  return (
    <div data-specimen={token.name} className="h-24 rounded-lg border bg-surface" style={shadow} />
  )
}

function ShadowExamples({ tokens }: { tokens: ShadowToken[] }) {
  return tokens.map(token => (
    <div key={token.name} className="flex flex-col gap-3">
      <ShadowSample token={token} />
      <div className="flex flex-col gap-1">
        <TokenName name={token.name} css={token.css} />
        {token.description && <Prose text={token.description} />}
      </div>
    </div>
  ))
}

function isSpecialShadow(token: ShadowToken) {
  return ["shadow/well", "shadow/knob", "shadow/drawer"].includes(token.name)
}

/** Compare the three levels on the same surface, then see the shapes that need their own shadow. */
export function Shadows() {
  return (
    <div className="flex flex-col gap-8">
      <Section title="Elevation">
        <div className="grid gap-6 sm:grid-cols-3">
          <ShadowExamples tokens={TOKENS.shadows.filter(token => !isSpecialShadow(token))} />
        </div>
      </Section>
      <Section title="Switches and side panels">
        <div className="grid gap-6 sm:grid-cols-3">
          <ShadowExamples tokens={TOKENS.shadows.filter(isSpecialShadow)} />
        </div>
      </Section>
    </div>
  )
}
