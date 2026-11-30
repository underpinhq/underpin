import type { ComponentProps, FocusEventHandler, ReactNode } from "react"
import { mediaEdgeClasses, mediaVeilClasses } from "../lib/media-classes"
import { cn } from "../lib/variants"
import { Button } from "./button"
import { MediaAddTile } from "./media-tile"

/** The social card's shape, 1200 × 630, held at any width. */
const COVER_RATIO_CLASSES = "aspect-[1.91/1]"

type CoverImageFieldProps = Omit<ComponentProps<"div">, "onBlur"> & {
  /** The cover's URL, or its local preview while it uploads. Without it the field is empty. */
  src?: string | null

  /** The image's text alternative. */
  alt?: string

  /** Veils the preview with `uploadingLabel` while the file is on its way. */
  uploading?: boolean

  /** Files are held over the empty field: it turns to the brand tint. */
  dragOver?: boolean

  /** A click on the empty field: open the app's file picker. */
  onAdd?: () => void

  /** Replace, on a filled field: open the file picker again. */
  onReplace?: () => void

  /** Remove, on a filled field. */
  onRemove?: () => void

  /** Disables every control in the field. */
  disabled?: boolean

  // What a `Field` hands its control, put on the field's first control (the empty target, or
  // Replace), so the label focuses it and the description and error are read with it.
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  "aria-required"?: boolean
  onBlur?: FocusEventHandler<HTMLButtonElement>

  addLabel?: ReactNode
  dropLabel?: ReactNode
  replaceLabel?: string
  removeLabel?: string
  uploadingLabel?: string
}

/**
 * A single image field for a post or page cover, at the 1.91:1 social card ratio across the width
 * it is given. Empty, it is a dashed target that a click or a drop fills; filled, it shows the
 * image with Replace and Remove; uploading, it veils the local preview. Put it in a `Field`, which
 * draws the label, the hint and the error. Picking, dropping and uploading stay with the app: pass
 * `onDragOver` and `onDrop` to the field itself.
 */
export function CoverImageField({
  src,
  alt = "",
  uploading = false,
  dragOver,
  onAdd,
  onReplace,
  onRemove,
  disabled,
  id,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  "aria-required": required,
  onBlur,
  addLabel = "Add cover image",
  dropLabel,
  replaceLabel = "Replace",
  removeLabel = "Remove",
  uploadingLabel = "Uploading…",
  className,
  ...props
}: CoverImageFieldProps) {
  const control = {
    id,
    disabled,
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
    "aria-required": required,
    onBlur,
  }

  if (!src) {
    return (
      <div className={cn("flex", className)} {...props}>
        <MediaAddTile
          label={addLabel}
          dropLabel={dropLabel}
          dragOver={dragOver}
          className={COVER_RATIO_CLASSES}
          onClick={onAdd}
          {...control}
        />
      </div>
    )
  }

  return (
    <div
      className={cn(
        "relative isolate w-full overflow-hidden rounded-lg bg-fill",
        COVER_RATIO_CLASSES,
        className,
      )}
      {...props}
    >
      <img src={src} alt={alt} className="absolute inset-0 size-full object-cover" />

      {uploading ? (
        <output className={mediaVeilClasses}>{uploadingLabel}</output>
      ) : (
        <div className="absolute top-2 right-2 flex gap-1.5">
          <Button variant="secondary" size="xs" onClick={onReplace} {...control}>
            {replaceLabel}
          </Button>
          <Button variant="secondary" size="xs" disabled={disabled} onClick={onRemove}>
            {removeLabel}
          </Button>
        </div>
      )}

      <div className={mediaEdgeClasses} />
    </div>
  )
}
