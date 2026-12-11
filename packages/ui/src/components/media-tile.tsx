import { mergeProps } from "@base-ui/react"
import { useRender } from "@base-ui/react/use-render"
import type { ComponentProps, ReactNode } from "react"
import { PlayIcon, PlusIcon } from "../lib/icons"
import { mediaEdgeClasses, mediaVeilClasses } from "../lib/media-classes"
import { variants } from "../lib/variants"
import { Badge } from "./badge"
import { Button } from "./button"

/**
 * Where a tile's media is in its upload: `ready` shows it, `waiting` is queued behind other
 * uploads, `uploading` is on its way, `error` failed and says why.
 */
export type MediaTileStatus = "ready" | "waiting" | "uploading" | "error"

const mediaTile = variants({
  slots: {
    root: [
      "@container/media group/media relative isolate aspect-video overflow-hidden rounded-lg bg-fill",
      // The 2px focus ring around the whole tile while it or one of its actions has keyboard
      // focus, as on a row.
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
    // Shown while the tile is hovered or holds focus, and always on a touch screen, which has no
    // hover to reveal it.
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
  /** The image's URL: the upload, its local preview while it uploads, or a video's thumbnail. */
  src?: string | null

  /** The image's text alternative. Defaults to the caption when that is plain text. */
  alt?: string

  /** Shown over a gradient at the foot of the tile. */
  caption?: ReactNode

  /** Where the media is in its upload. */
  status?: MediaTileStatus

  /**
   * What the veil says: the reason an upload failed (a file too large, a wrong type, a failed
   * download, video lookup or capture). Waiting and Uploading have their own default.
   */
  message?: ReactNode

  /** Draws a Retry button under an error's message. */
  onRetry?: () => void

  /** Marks the tile as the gallery's cover. */
  cover?: boolean

  /** Marks the image as a capture of the website, which a Recapture action can refresh. */
  capture?: boolean

  /** Draws the play button and this provider's badge (YouTube, Vimeo, Loom) for a video. */
  provider?: string

  /**
   * The controls at the top right, shown on hover and focus: usually one secondary `xs` icon
   * button opening the tile's menu (Edit caption, Make cover, Move earlier, Move later, Remove).
   */
  actions?: ReactNode

  coverLabel?: string
  captureLabel?: string
  waitingLabel?: string
  uploadingLabel?: string
  retryLabel?: string
}

/**
 * One item of a gallery field: an image, a capture of a website or a video, 16:9. A tile that is
 * not ready draws a veil over the local preview with its status, and an error adds the reason
 * and Retry. The tile only draws: uploading, ordering and the menu stay with the app.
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

      {/* Reserve the actions even before hover. On a narrow video, a second badge
          moves below the play button to the start of the caption. */}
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

      {/* Mounted for the tile's whole life with only its text changing, so a screen reader
          announces each new status. The veil's own copy of the text is hidden from it. */}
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
  /** What a click does. */
  label?: ReactNode

  /** What the field takes, under the label. */
  hint?: ReactNode

  /** Files are held over the tile: it turns to the brand tint and reads `dropLabel`. */
  dragOver?: boolean

  dropLabel?: ReactNode
}

/**
 * The tile that adds media: the last tile of a gallery, and the whole field while it is empty. A
 * dashed target that opens the app's menu or file picker on a click (pass the menu's trigger as
 * `render`), and turns to the brand tint while files are held over it (`dragOver`). Dropping and
 * uploading stay with the app.
 */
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

  // `data-drag-over` sits outside `mergeProps`, whose button props type has no room for a custom
  // data attribute. `type` defaults to "button" on a real button, so a tile in a form never
  // submits it.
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
