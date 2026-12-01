"use client"

import { type ComponentProps, type FocusEventHandler, type ReactNode, useRef } from "react"
import { mediaEdgeClasses, mediaVeilClasses } from "../lib/media-classes"
import { cn } from "../lib/variants"
import { Button } from "./button"
import { MediaAddTile } from "./media-tile"

/** The social card's shape, 1200 × 630, held at any width. */
const COVER_RATIO_CLASSES = "aspect-[1.91/1]"

/** The empty target while a first file uploads: solid and still, with its plus hidden. */
const ADD_TARGET_UPLOADING_CLASSES =
  "cursor-progress border-solid border-edge-subtle bg-fill hover:bg-fill [&>svg]:hidden"

type CoverImageFieldProps = Omit<ComponentProps<"div">, "onBlur"> & {
  /** The cover's URL, or its local preview while it uploads. Without it the field is empty. */
  src?: string | null

  /** The image's text alternative. */
  alt?: string

  /**
   * The file is on its way: the preview is veiled, or the empty target reads `uploadingLabel`.
   * Every control stays in place, disabled, so focus never drops out of the field.
   */
  uploading?: boolean

  /** Files are held over the empty field: it turns to the brand tint. */
  dragOver?: boolean

  /** A click on the empty field: open the app's file picker. */
  onAdd?: () => void

  /** Replace, on a filled field: open the file picker again. */
  onReplace?: () => void

  /** Remove, on a filled field. Focus moves to the empty target that takes the image's place. */
  onRemove?: () => void

  /** Disables every control in the field. */
  disabled?: boolean

  // What a `Field` hands its control, put on the field's first control (the empty target, or
  // Replace), so the label focuses it and the description and error are read with it.
  "aria-describedby"?: string
  "aria-invalid"?: boolean
  "aria-required"?: boolean
  onBlur?: FocusEventHandler<HTMLButtonElement>

  addLabel?: string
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
  // Set by Remove, read once by the empty target as it mounts in the image's place.
  const isRefocusing = useRef(false)

  // Each control is named by its own words rather than the field's label, so what a screen reader
  // says matches what the button shows. The label still focuses the first one.
  const control = {
    id,
    disabled,
    "aria-describedby": describedBy,
    "aria-invalid": invalid,
    "aria-required": required,
    "aria-disabled": uploading || undefined,
    onBlur,
  }

  function focusIfRefocusing(target: HTMLButtonElement | null) {
    if (!target || !isRefocusing.current) return
    isRefocusing.current = false
    target.focus()
  }

  function remove() {
    if (uploading) return
    isRefocusing.current = true
    onRemove?.()
  }

  return (
    <div className={cn("relative w-full", className)} {...props}>
      {/* Mounted for the field's whole life with only its text changing, so the upload is
          announced as it starts. */}
      <output className="sr-only">{uploading ? uploadingLabel : ""}</output>

      {src ? (
        <div
          className={cn("relative isolate overflow-hidden rounded-lg bg-fill", COVER_RATIO_CLASSES)}
        >
          <img src={src} alt={alt} className="absolute inset-0 size-full object-cover" />

          {uploading && (
            <div aria-hidden className={mediaVeilClasses}>
              {uploadingLabel}
            </div>
          )}

          <div className="absolute top-2 right-2 flex gap-1.5">
            <Button
              variant="secondary"
              size="xs"
              aria-label={replaceLabel}
              onClick={uploading ? undefined : onReplace}
              {...control}
            >
              {replaceLabel}
            </Button>
            <Button
              variant="secondary"
              size="xs"
              disabled={disabled}
              aria-disabled={uploading || undefined}
              onClick={remove}
            >
              {removeLabel}
            </Button>
          </div>

          <div className={mediaEdgeClasses} />
        </div>
      ) : (
        <MediaAddTile
          ref={focusIfRefocusing}
          label={uploading ? uploadingLabel : addLabel}
          dropLabel={dropLabel}
          dragOver={dragOver && !uploading}
          aria-label={uploading ? uploadingLabel : addLabel}
          className={cn(COVER_RATIO_CLASSES, uploading && ADD_TARGET_UPLOADING_CLASSES)}
          onClick={uploading ? undefined : onAdd}
          {...control}
        />
      )}
    </div>
  )
}
