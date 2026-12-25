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

import { XIcon } from "lucide-react"

interface GalleryToolbarProps {
  galleryMode: GalleryMode
  setGalleryMode: (v: GalleryMode) => void
  selectedState: [Photo[], Dispatch<SetStateAction<Photo[]>>]
  onDelete: (photos: Photo[]) => Promise<void>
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
  const editing = galleryMode === "editing"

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
          "z-10 sticky top-16 mb-6 shadow-md bg-muted",
          "md:top-2 transition-[margin]",
          editing
            // Phones: the mode switch, then the actions, then the count. Wider: one pill.
            ? "mx-2 p-2 grid grid-cols-2 items-center gap-2 rounded-3xl sm:mx-4 sm:px-4 sm:flex sm:rounded-full"
            : "w-fit mx-auto md:ml-auto md:mr-0 px-4 py-2 flex items-center gap-1 rounded-full"
        )}
      >
        {/* Each child keeps its slot in both modes, so the upload button never remounts and
            loses its staged files or progress. */}
        { editing &&
          <span aria-live="polite" className="px-2 font-medium tabular-nums max-sm:order-4 max-sm:col-span-2 max-sm:text-center">
            {selected.length} selected
          </span>
        }
        { editing &&
          <Button
            variant="destructive"
            className={cn(
              "px-3 rounded-full max-sm:order-2 max-sm:h-10 sm:mr-auto",
              !canUpload && "max-sm:col-span-2"
            )}
            hasRipple={true}
            onClick={() => setConfirmOpen(true)}
            disabled={selected.length === 0 || deleting}
          >
            { !deleting ? (
              <><Trash2Icon /> Delete</>
            ) : (
              <><LoaderCircleIcon className="animate-spin" /> Deleting...</>
            )}
          </Button>
        }
        <span className={cn("flex", editing && "max-sm:order-1 max-sm:col-span-2 max-sm:[&>button]:h-10 max-sm:[&>button]:w-full max-sm:[&>button]:justify-center")}>
          <SwitchGalleryModeButton galleryMode={galleryMode} setGalleryMode={setGalleryMode} />
        </span>
        { canUpload &&
          <span className={cn("flex", editing && "max-sm:order-3 max-sm:[&>button]:h-10 max-sm:[&>button]:w-full")}>
            <UploadPhotosButton onUploaded={onUploaded} />
          </span>
        }
      </div>

      <AlertDialog open={confirmOpen} onOpenChangeComplete={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              { selected.length > 1
                ? `Delete these ${selected.length} selected photos?`
                : "Delete this selected photo?"
              }
            </AlertDialogTitle>
            <AlertDialogDescription>
              It will be permanently removed for everyone. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="max-h-[calc(50svh)] overflow-y-auto grid grid-cols-3 lg:grid-cols-4 gap-2 place-items-center">
            { selected.map(photo => (
              <span className="relative">
                <Button
                  variant="outline"
                  size="icon-xs"
                  className="absolute top-1 right-1 rounded-full"
                  onClick={() => {
                    const newSelected = selected.filter(p => p.id !== photo.id)
                    setSelected(newSelected)
                    if (newSelected.length === 0) setConfirmOpen(false)
                  }}
                >
                  <XIcon />
                </Button>
                <img src={photo.thumbUrl} className="size-full object-cover rounded-xs shadow-md" />
              </span>
            ))}
          </div>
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
