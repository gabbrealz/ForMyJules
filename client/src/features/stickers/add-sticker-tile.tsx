import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { ImageIcon, ImagePlusIcon, UploadIcon } from "lucide-react"

import { Button } from "#components/ui/button"
import { PickerTile } from "#components/picker-tile"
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
import { uploadPhoto, type Photo } from "#features/photos"

/** Same limit as the server's. */
const MAX_LABEL_LENGTH = 40

function describeError(error: unknown): string {
  // createImageBitmap rejects with this when the browser can't decode the file.
  if (error instanceof DOMException && error.name === "InvalidStateError") {
    return "Couldn't read this image. Try a PNG, JPEG or WebP."
  }
  return error instanceof Error ? error.message : "Couldn't add the sticker."
}

/** The tray's "add" tile: uploads an image as a sticker. */
export function AddStickerTile({
  disabled = false,
  onAdded,
}: {
  disabled?: boolean
  onAdded: (photo: Photo) => void
}) {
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
    [preview]
  )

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
    if (!file || uploading) return

    setUploading(true)
    setError(null)
    try {
      const photo = await uploadPhoto(file, {
        kind: "sticker",
        label: label.trim() || undefined,
      })
      onAdded(photo)
      setOpen(false)
      toast.add({ type: "success", title: "Sticker added" })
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
          <PickerTile
            label="Add New"
            className="border-transparent bg-transparent p-0 before:hidden"
            hasRipple={false}
            disabled={disabled}
            thumbnail={
              <span className="grid size-full place-items-center rounded-sm border-2 border-dashed border-field-border transition-colors group-hover/button:border-primary group-hover/button:bg-primary/5 group-focus-visible/button:border-primary">
                <ImagePlusIcon className="size-6 text-muted-foreground transition-colors group-hover/button:text-primary group-focus-visible/button:text-primary" />
              </span>
            }
          />
        }
      />
      <DialogContent showCloseButton={false}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>Add a Sticker</DialogTitle>
          </DialogHeader>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="sticker-file">Image</FieldLabel>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                hidden
                tabIndex={-1}
                onChange={(e) => {
                  const chosen = e.target.files?.[0]
                  if (!chosen) return
                  setFile(chosen)
                  setError(null)
                }}
              />
                <div className="grid w-full p-4 place-items-center overflow-hidden rounded-lg border bg-background">
                  {preview ? (
                    <img
                      src={preview}
                      alt="Preview of the chosen image"
                      className="h-40 w-full object-contain"
                    />
                  ) : (
                    <div className="h-40 w-full flex flex-col justify-center items-center gap-2 text-muted-foreground">
                      <ImageIcon className="size-8" aria-hidden />
                      <span className="text-sm">No image chosen</span>
                    </div>
                  )}
                </div>
              <Button
                id="sticker-file"
                type="button"
                variant={file ? "outline" : "default"}
                size="lg"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadIcon />
                {file ? "Change image" : "Choose image"}
              </Button>
            </Field>
            <Field>
              <FieldLabel htmlFor="sticker-label">Name (optional)</FieldLabel>
              <Input
                id="sticker-label"
                className="bg-background"
                value={label}
                maxLength={MAX_LABEL_LENGTH}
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
            <Button type="submit" hasRipple={true} disabled={!file || uploading}>
              {uploading && <Spinner />}
              {uploading ? "Adding Sticker…" : "Add Sticker"}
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
