import { useState, type Dispatch, type SetStateAction } from "react"
import { cn } from "cn"

import { Trash2Icon, LoaderCircleIcon } from "lucide-react"
import { Button } from "#components/ui/button"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "#components/ui/alert-dialog"

import type { Photo, GalleryMode } from "../types.ts"
import { UploadPhotosButton } from "./upload-photos-button.tsx"
import { SwitchGalleryModeButton } from "./switch-gallery-mode-button.tsx"

interface GalleryToolbarProps {
  galleryMode: GalleryMode
  setGalleryMode: (v: GalleryMode) => void
  selectedState: [string[], Dispatch<SetStateAction<string[]>>]
  onDelete: (photoIds: string[]) => Promise<void>
  canUpload: boolean
  onUploaded?: (photos: Photo[]) => void
}

export function GalleryToolbar({
  galleryMode,
  setGalleryMode,
  selectedState,
  onDelete,
  canUpload,
  onUploaded,
}: GalleryToolbarProps) {
  const [selected, setSelected] = selectedState

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    setConfirmOpen(false)
    setDeleting(true)

    try {
      await onDelete(selected)
    }
    catch (err) {
      
    }
    finally {
      setDeleting(false)
      setSelected([])
    }
  }

  return (
    <>
      <div
        role="toolbar"
        aria-label="Gallery actions"
        className={cn(
          "z-10 sticky top-16 mx-auto mb-6 px-4 py-2 flex flex-wrap justify-between items-center gap-2 rounded-xl shadow-md bg-muted",
          "md:top-2 md:ml-auto md:mr-0",
          galleryMode === "editing" ? "w-full" : "w-fit"
        )}
      >
        { galleryMode === "editing" &&
          <div className="grid grid-cols-2 place-items-center gap-4">
            <span className="font-medium">{selected.length} selected</span>
            <div className="flex justify-center items-center gap-2">
              <Button
                variant="destructive"
                className="px-4 rounded-full"
                onClick={() => setConfirmOpen(true)}
                >
                { !deleting ? (
                  <><Trash2Icon /> Delete</>
                ) : (
                  <><LoaderCircleIcon className="animate-spin" /> Deleting...</>
                )
              }
              </Button>         
            </div>
          </div>
        }
        <span className="flex justify-center items-center gap-1">
          <SwitchGalleryModeButton galleryMode={galleryMode} setGalleryMode={setGalleryMode} />
          { canUpload && <UploadPhotosButton onUploaded={onUploaded} /> }
        </span>
      </div>

      <AlertDialog open={confirmOpen} onOpenChangeComplete={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete these {selected.length} selected photos?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be permanently removed for everyone. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setConfirmOpen(false)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void handleDelete()}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
