import { mergeProps } from "@base-ui/react"
import { useRender } from "@base-ui/react/use-render"
import type { ComponentProps, ReactNode } from "react"
import { PlayIcon, PlusIcon } from "../../lib/icons"
import { mediaEdgeClasses, mediaVeilClasses } from "../../lib/media-classes"
import { variants } from "../../lib/variants"
import { Badge } from "../primitives/badge"
import { Button } from "../primitives/button"

export type MediaTileStatus = "ready" | "waiting" | "uploading" | "error"

const mediaTile = variants({
  slots: {
    root: [
      "@container/media group/media relative isolate aspect-video overflow-hidden rounded-lg bg-fill",
      "has-focus-visible:outline-2 has-focus-visible:-outline-offset-1 has-focus-visible:outline-focus",
    ],
    media: "absolute inset-0 size-full object-cover",
    play: "absolute top-1/2 left-1/2 flex size-9 @max-[10rem]/media:size-7 -translate-1/2 items-center justify-center rounded-full bg-media-shade text-media-ink [&_svg]:size-4",
    caption:
      "absolute inset-x-0 bottom-0 flex h-9 items-end bg-linear-to-b from-transparent to-media-shade px-2.5 pb-2 text-xs text-media-ink",
    shade:
      "pointer-events-none absolute inset-0 bg-ink/8 opacity-0 transition-opacity duration-150 ease-out group-hover/media:opacity-100",
    header: "pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-1",
    badges: "flex min-w-0 items-start gap-1 [&>*]:min-w-0",
    badge: "text-ink",
    veil: mediaVeilClasses,
    // Keep actions visible on touchscreens without hover.
    actions: [
      "pointer-events-auto z-10 ms-auto flex shrink-0 items-center gap-1 opacity-0 transition-opacity duration-150 ease-out",
      "group-hover/media:opacity-100 group-focus-within/media:opacity-100 pointer-coarse:opacity-100",
    ],
  },

  variants: {
    status: {
      ready: {},
      waiting: {},
      uploading: {},
      error: { veil: "bg-surface/86 text-danger-ink" },
    },
  },
})

type MediaTileProps = ComponentProps<"div"> & {
  /** Accepts an image URL, local preview or video thumbnail. */
  src?: string | null

  /** The image's text alternative. Defaults to the caption when that is plain text. */
  alt?: string

  caption?: ReactNode

  status?: MediaTileStatus

  /** Explains a failed upload. Waiting and uploading have default messages. */
  message?: ReactNode

  /** Shows a retry button when the upload fails. */
  onRetry?: () => void

  cover?: boolean

  /** Identifies a website screenshot that can be recaptured. */
  capture?: boolean

  /** Shows a play button and the video provider's badge. */
  provider?: string

  /** Controls in the top corner, such as a menu for editing or removing the item. */
  actions?: ReactNode

  coverLabel?: string
  captureLabel?: string
  waitingLabel?: string
  uploadingLabel?: string
  retryLabel?: string
}

/**
 * Shows a gallery image, website capture or video thumbnail with its upload status. The app
 * handles uploads and ordering.
 */
export function MediaTile({
  src,
  alt,
  caption,
  status = "ready",
  message,
  onRetry,
  cover = false,
  capture = false,
  provider,
  actions,
  coverLabel = "Cover",
  captureLabel = "Website",
  waitingLabel = "Waiting",
  uploadingLabel = "Uploading…",
  retryLabel = "Retry",
  className,
  children,
  ...props
}: MediaTileProps) {
  const styles = mediaTile({ status })
  const statusLabels: Partial<Record<MediaTileStatus, string>> = {
    waiting: waitingLabel,
    uploading: uploadingLabel,
  }
  const veilMessage = message ?? statusLabels[status]
  const hasLabel = cover || capture
  const hasBadges = hasLabel || Boolean(provider)
  const moveProvider = hasLabel && Boolean(provider)
  const imageAlt = alt ?? (typeof caption === "string" ? caption : "")

  return (
    <div className={styles.root({ className })} {...props}>
      {src && <img src={src} alt={imageAlt} className={styles.media()} />}
      {children}

      {provider && (
        <span className={styles.play()}>
          <PlayIcon />
        </span>
      )}

      {status === "ready" && <div className={styles.shade()} />}

      {/* Reserve room for actions before hover so video badges stay in place. */}
      {(hasBadges || Boolean(actions)) && (
        <div className={styles.header()}>
          {hasBadges && (
            <div className={styles.badges()}>
              {cover && (
                <Badge tone="brand" variant="solid" size="sm">
                  <span className="truncate">{coverLabel}</span>
                </Badge>
              )}
              {capture && (
                <Badge variant="outline" size="sm" className={styles.badge()}>
                  <span className="truncate">{captureLabel}</span>
                </Badge>
              )}
              {provider && (
                <Badge
                  variant="outline"
                  size="sm"
                  className={styles.badge({
                    className: moveProvider && "@max-[14rem]/media:hidden",
                  })}
                >
                  <span className="truncate">{provider}</span>
                </Badge>
              )}
            </div>
          )}
          {actions && <div className={styles.actions()}>{actions}</div>}
        </div>
      )}

      {(Boolean(caption) || moveProvider) && (
        <div className={styles.caption({ className: !caption && "@min-[14rem]/media:hidden" })}>
          <span className="truncate">
            {moveProvider && (
              <span className="@min-[14rem]/media:hidden">
                {provider}
                {caption && " · "}
              </span>
            )}
            {caption}
          </span>
        </div>
      )}

      {/* Keep the live region mounted so screen readers announce status changes. */}
      <output className="sr-only">{status === "ready" ? "" : veilMessage}</output>

      {status !== "ready" && (
        <div className={styles.veil()}>
          {veilMessage && <p aria-hidden>{veilMessage}</p>}

          {status === "error" && onRetry && (
            <Button variant="secondary" size="xs" onClick={onRetry}>
              {retryLabel}
            </Button>
          )}
        </div>
      )}

      <div className={mediaEdgeClasses} />
    </div>
  )
}

const mediaAddTile = variants({
  slots: {
    root: [
      "flex aspect-video w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-edge-strong bg-canvas px-4 text-center",
      "transition-colors duration-75 ease-out hover:bg-fill-subtle",
      "disabled:cursor-not-allowed disabled:opacity-50",
    ],
    icon: "mb-1 size-5 text-ink-secondary",
    label: "text-control font-medium text-ink",
    hint: "text-xs text-ink-muted",
  },

  variants: {
    dragOver: {
      true: {
        root: "border-brand bg-brand-subtle hover:bg-brand-subtle",
        icon: "text-brand-ink",
        label: "text-brand-ink",
      },
    },
  },
})

type MediaAddTileProps = useRender.ComponentProps<"button"> & {
  label?: ReactNode

  hint?: ReactNode

  /** Shows `dropLabel` while files hover over the tile. */
  dragOver?: boolean

  dropLabel?: ReactNode
}

/** Opens a file picker or menu from a gallery. Handle file drops and uploads in the app. */
export function MediaAddTile({
  label = "Add media",
  hint,
  dragOver = false,
  dropLabel = "Drop to upload",
  className,
  render,
  ...props
}: MediaAddTileProps) {
  const styles = mediaAddTile({ dragOver })

  // Keep custom data attributes outside mergeProps because its button type excludes them.
  return useRender({
    defaultTagName: "button",
    render,
    props: {
      "data-drag-over": dragOver || undefined,
      ...(!render && { type: "button" }),
      ...mergeProps<"button">(
        {
          className: styles.root({ className }),
          children: (
            <>
              <PlusIcon className={styles.icon()} />
              <span className={styles.label()}>{dragOver ? dropLabel : label}</span>
              {hint && <span className={styles.hint()}>{hint}</span>}
            </>
          ),
        },
        props,
      ),
    },
  })
}
