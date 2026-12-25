import { useState, useRef, type ChangeEvent, type DragEvent } from "react"
import { cn } from "cn"
import { UploadIcon, TrashIcon, ImagePlusIcon } from "lucide-react"

import { ImageViewer } from "./image-viewer.tsx"

import { Label } from "#components/ui/label"
import { Button } from "#components/ui/button"
import { Spinner } from "#components/ui/spinner"
import { Switch } from "#components/ui/switch"
import {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogContent,
} from "#components/ui/dialog"
import {
  Item,
  ItemContent,
  ItemTitle,
  ItemActions,
  ItemDescription,
  ItemMedia,
} from "#components/ui/item"
import { useUploadPhotos } from "../hooks/use-upload-photos.ts"
import type { Photo } from "../types.ts"
import { bytesToMb } from "../utils.ts" 
import { MAX_IMAGE_SIZE, SAFE_IMAGE_SIZE } from "../constants.ts"

/** True for files dragged in from outside, not for text or an image dragged within the page. */
const isFileDrag = (event: DragEvent) => event.dataTransfer.types.includes("Files")

export function UploadPhotosButton({
  onUploaded,
}: {
  /** Called with the photos that were saved, once the whole batch has finished. */
  onUploaded?: (photos: Photo[]) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  const [openImageUrl, setOpenImageUrl] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const {
    stagedFiles, previews, progress, uploading,
    addToStagedFiles, removeStagedFile, compressStagedFile, upload,
  } = useUploadPhotos({ onUploaded })

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    // Copy first: clearing the input empties the live FileList.
    const files = Array.from(event.target.files ?? [])
    event.target.value = "" // so picking the same files again still fires onChange

    addToStagedFiles(files)
  }

  const handleDragOver = (event: DragEvent) => {
    if (!isFileDrag(event) || uploading) return
    event.preventDefault() // marks the zone as a drop target
    event.dataTransfer.dropEffect = "copy"
    setDragging(true)
  }

  const handleDragLeave = (event: DragEvent) => {
    // Moving over the zone's own children also fires dragleave.
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setDragging(false)
  }

  const handleDrop = (event: DragEvent) => {
    if (!isFileDrag(event)) return
    event.preventDefault()
    setDragging(false)
    // Files added mid-upload would be cleared when the batch finishes.
    if (!uploading) addToStagedFiles(Array.from(event.dataTransfer.files))
  }

  // A file dropped beside the zone would otherwise open in the tab and lose the staged files.
  const blockStrayDrop = (event: DragEvent) => {
    if (!isFileDrag(event) || event.defaultPrevented) return
    event.preventDefault()
    event.dataTransfer.dropEffect = "none"
  }

  return (
    <>
      <Dialog>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          tabIndex={-1}
          onChange={handleChange}
        />
        <DialogTrigger render={
          <Button
            type="button"
            hasRipple={true}
            className="px-4 rounded-full"
            disabled={uploading}
            onClick={() => {
              if (stagedFiles.length === 0) inputRef?.current?.click()
            }}
          >
            {uploading ? <Spinner /> : <UploadIcon />}
            {uploading && progress
              ? `Uploading ${progress.done}/${progress.total}…`
              : "Upload Photos"}
          </Button>
        }/>
        {/* React events bubble out of the dialog's portal, so this covers the backdrop too. */}
        <div className="contents" onDragOver={blockStrayDrop} onDrop={blockStrayDrop}>
        <DialogContent showCloseButton={false} className="w-[calc(100%-2rem)] max-w-180!">
          <form onSubmit={
            (e) => {
              e.preventDefault()
              upload()
            }
          }>
            <DialogHeader className="mb-2">
              <DialogTitle className="text-lg font-bold">Upload Photos</DialogTitle>
            </DialogHeader>
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              onDragEnter={handleDragOver}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={cn(
                "flex w-full flex-col items-center gap-1 rounded-lg border-2 border-dashed px-4 text-center cursor-pointer transition-colors outline-none",
                "hover:border-primary/60 hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                "disabled:pointer-events-none disabled:opacity-50",
                stagedFiles.length === 0 ? "py-10" : "py-4",
                dragging && "border-primary bg-primary/10"
              )}
            >
              <ImagePlusIcon aria-hidden="true" className="size-6 text-muted-foreground" />
              <span className="font-medium">
                {dragging ? "Drop to add" : (
                  <>
                    <span className="pointer-coarse:hidden">Drag photos here or click to browse</span>
                    <span className="hidden pointer-coarse:inline">Tap to add photos</span>
                  </>
                )}
              </span>
              <span className="text-xs text-muted-foreground">
                JPEG, PNG, WebP or GIF
              </span>
            </button>
            <div className="py-4 flex max-h-[40svh] flex-col gap-2 overflow-y-auto">
              { stagedFiles.map((stagedFile, i) => {
                  const { compress } = stagedFile
                  const { name: fileName, type: fileType, size: fileSize } = stagedFile.file
                  const allowImagePreview = fileType.startsWith("image/")

                  return (
                    <Item key={fileName} className="p-2">
                      <ItemMedia>
                        <img
                          tabIndex={0}
                          src={previews[i]}
                          alt={`Uploaded file: ${fileName}`}
                          className={cn("size-18 object-cover rounded-sm", allowImagePreview ? "cursor-pointer" : "")}
                          onClick={allowImagePreview ? () => setOpenImageUrl(previews[i]) : undefined}
                        />
                      </ItemMedia>
                      <ItemContent>
                        <ItemTitle>{fileName}</ItemTitle>
                        <ItemDescription>
                          {bytesToMb(fileSize)} MB
                        </ItemDescription>
                        <ul>
                          { stagedFile.problems.map((p, i) => {
                            if (p.code === "file_size_high_warning" && compress) return

                            let label = ""
                            if (p.code === "file_size_high_warning")
                              label = `File is larger than the safe threshold (${bytesToMb(SAFE_IMAGE_SIZE)} MB)`
                            else if (p.code === "max_file_size_problem")
                              label = `File is larger than the max limit (${bytesToMb(MAX_IMAGE_SIZE)} MB)`
                            else if (p.code === "forbidden_file_type")
                              label = "File extension is not allowed"
                            else
                              label = "File has a problem"
                            
                            return (
                              <li
                                key={i}
                                className={cn(
                                  p.severity === "warning_1"
                                  ? "text-orange-400"
                                  : p.severity === "warning_2"
                                  ? "text-amber-600"
                                  : p.severity === "critical"
                                  ? "text-red-500"
                                  : "text-red-500"
                                )}
                              >
                                {label}
                              </li>
                            )
                          })}
                        </ul>
                      </ItemContent>
                      <ItemActions className="ml-auto gap-4 justify-center">
                        <span className="flex items-center gap-2">
                          <Label htmlFor="compress-switch" className="text-xs text-muted-foreground">
                            Compress
                          </Label>
                          <Switch
                            id="compress-switch"
                            checked={compress}
                            onCheckedChange={() => compressStagedFile(fileName, !compress)}
                          />
                        </span>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Remove"
                          onClick={() => removeStagedFile(fileName)}
                        >
                          <TrashIcon />
                        </Button>
                      </ItemActions>
                    </Item>
                  )
              })}
              { stagedFiles.length === 0 &&
                <div className="flex justify-center text-muted-foreground">
                  No files have been staged for uploading.
                </div>
              }
            </div>
            <DialogFooter>
              <Button
                type="submit"
                disabled={
                  stagedFiles.length === 0 ||
                  stagedFiles.find(
                    sf => sf.problems.find(p => p.severity === "critical") !== undefined
                  ) !== undefined ||
                  uploading
                }
                hasRipple={true}
                className="px-4"
              >
                {uploading ? <Spinner /> : <UploadIcon />}
                {uploading && progress
                  ? `Uploading ${progress.done}/${progress.total}…`
                  : "Upload"}
              </Button>
            <DialogClose render={
              <Button variant="outline" className="px-4">
                Cancel
              </Button>
            }/>
            </DialogFooter>
          </form>
        </DialogContent>
        </div>
      </Dialog>

      <ImageViewer imageUrl={openImageUrl} onClose={() => setOpenImageUrl(null)} />
    </>
  )
}
