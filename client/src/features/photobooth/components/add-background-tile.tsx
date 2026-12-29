import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { ImageIcon, ImagePlusIcon, UploadIcon } from "lucide-react"

import { Button } from "#components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "#components/ui/field"
import { Input } from "#components/ui/input"
import { Spinner } from "#components/ui/spinner"
import { toast } from "#components/ui/toast"
import { canManagePhotos, useRequiredUser } from "#features/auth"
import { uploadPhoto, type Photo } from "#features/photos"

import { BackgroundTile } from "./background-tile"

/** Same limit as the server's. */
const MAX_LABEL_LENGTH = 40

function describeError(error: unknown): string {
  // createImageBitmap rejects with this when the browser can't decode the file (e.g. HEIC).
  if (error instanceof DOMException && error.name === "InvalidStateError") {
    return "Couldn't read this image. Try a JPEG, PNG or WebP."
  }
  return error instanceof Error ? error.message : "Couldn't add the background."
}

/**
 * A tile of the background picker: uploads a custom backdrop under a name. Shown only to
 * those who may upload (admin and partner).
 */
export function AddBackgroundTile({
  disabled = false,
  onAdded,
}: {
  disabled?: boolean
  /** Called with the saved backdrop. */
  onAdded: (photo: Photo) => void
}) {
  const user = useRequiredUser()
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [label, setLabel] = useState("")
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  if (!canManagePhotos(user)) return null

  const handleOpenChange = (next: boolean) => {
    if (uploading) return // the upload finishes into this dialog
    setOpen(next)
    if (next) {
      setFile(null)
      setLabel("")
      setError(null)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = label.trim()
    if (!file || !name || uploading) return

    setUploading(true)
    setError(null)
    try {
      const photo = await uploadPhoto(file, { kind: "photobooth-bg", label: name })
      onAdded(photo)
      setOpen(false)
      toast.add({ type: "success", title: "Background added" })
    } catch (err) {
      setError(describeError(err))
    } finally {
      setUploading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <BackgroundTile
            label="Add Background"
            disabled={disabled}
            thumbnail={
              <span className="grid size-full place-items-center rounded-sm border-2 border-dashed border-field-border">
                <ImagePlusIcon className="size-6 text-muted-foreground" />
              </span>
            }
          />
        }
      />
      <DialogContent showCloseButton={false}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>Add a Background</DialogTitle>
            <DialogDescription>
              It's saved for everyone and reusable after uploading.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="background-file">Image</FieldLabel>
              {/* The browser's own control can't be styled well, so a button opens it. */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                tabIndex={-1}
                onChange={(e) => {
                  // Closing the file window without choosing keeps the current image.
                  const chosen = e.target.files?.[0]
                  if (!chosen) return
                  setFile(chosen)
                  setError(null)
                }}
              />
              {/* Shaped like the photos, so this is how the image will be cropped. */}
              <div className="grid aspect-4/3 w-full place-items-center overflow-hidden rounded-lg border bg-background">
                {preview ? (
                  <img
                    src={preview}
                    alt="Preview of the chosen image"
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <ImageIcon className="size-8" aria-hidden />
                    <span className="text-sm">No image chosen</span>
                  </div>
                )}
              </div>
              <Button
                id="background-file"
                type="button"
                variant={file ? "outline" : "default"}
                size="lg"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadIcon />
                {file ? "Change image" : "Choose image"}
              </Button>
              {file && <p className="truncate text-xs text-muted-foreground">{file.name}</p>}
            </Field>
            <Field>
              <FieldLabel htmlFor="background-label">Name</FieldLabel>
              <Input
                id="background-label"
                className="bg-background"
                value={label}
                maxLength={MAX_LABEL_LENGTH}
                placeholder="Enter background name"
                disabled={uploading}
                onChange={(e) => setLabel(e.target.value)}
              />
            </Field>
          </FieldGroup>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="submit" hasRipple={true} disabled={!file || !label.trim() || uploading}>
              {uploading && <Spinner />}
              {uploading ? "Adding background…" : "Add background"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
