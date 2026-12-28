import { useEffect, useMemo, useState, type FormEvent } from "react"
import { ImagePlusIcon } from "lucide-react"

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
            <DialogTitle>Add a background</DialogTitle>
            <DialogDescription>
              It's saved for everyone and compressed before uploading.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="background-file">Image</FieldLabel>
              <Input
                id="background-file"
                type="file"
                accept="image/*"
                disabled={uploading}
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null)
                  setError(null)
                }}
              />
              {preview && (
                <img
                  src={preview}
                  alt="Preview of the chosen image"
                  className="aspect-4/3 w-full rounded-md object-cover"
                />
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor="background-label">Name</FieldLabel>
              <Input
                id="background-label"
                value={label}
                maxLength={MAX_LABEL_LENGTH}
                placeholder="Beach sunset"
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
