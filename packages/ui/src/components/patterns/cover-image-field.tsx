"use client"

import { type ComponentProps, type FocusEventHandler, type ReactNode, useRef } from "react"
import { mediaEdgeClasses, mediaVeilClasses } from "../../lib/media-classes"
import { cn } from "../../lib/variants"
import { Button } from "../primitives/button"
import { MediaAddTile } from "./media-tile"

const COVER_RATIO_CLASSES = "aspect-[1.91/1]"

const ADD_TARGET_UPLOADING_CLASSES =
  "cursor-progress border-solid border-edge-subtle bg-fill hover:bg-fill [&>svg]:hidden"

type CoverImageFieldProps = Omit<ComponentProps<"div">, "onBlur"> & {
  /** Image URL or local preview during upload. */
  src?: string | null

  alt?: string

  /** Disables controls without moving focus while the file uploads. */
  uploading?: boolean

  /** Highlights the empty field during a drag. */
  dragOver?: boolean

  /** Open the file picker for an empty field. */
  onAdd?: () => void

  onReplace?: () => void

  /** Focus returns to the empty field after removal. */
  onRemove?: () => void

  disabled?: boolean

  // `Field` targets the first available control, either Add or Replace.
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
 * Previews a cover image at a 1.91:1 ratio. Handle file selection, drops and uploads in your app.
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
  const isRefocusing = useRef(false)

  // Use each button’s visible text for its accessible name.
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
      {/* Keep the live region mounted so screen readers announce the start of an upload. */}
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
          className={cn(COVER_RATIO_CLASSES, uploading && ADD_TARGET_UPLOADING_CLASSES)}
          onClick={uploading ? undefined : onAdd}
          {...control}
        />
      )}
    </div>
  )
}
