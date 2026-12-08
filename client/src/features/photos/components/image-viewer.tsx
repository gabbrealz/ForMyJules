import { useState } from "react"
import {
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react"
import { cn } from "cn"

import { Button } from "#components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "#components/ui/dialog"
import { usePanZoom, type PanZoom } from "../hooks/use-pan-zoom.ts"

/**
 * The full-size image. The thumbnail (already cached from the grid) shows right
 * away and the full image fades in on top once it has loaded. Zooming and
 * dragging transform both together.
 */
function ViewerImage({ imageUrl, setW, setH, panZoom }: {
  imageUrl: string
  setW: (w: number) => void
  setH: (h: number) => void
  panZoom: PanZoom
}) {
  return (
    <div
      ref={panZoom.viewportRef}
      {...panZoom.handlers}
      className={cn(
        "relative size-full touch-none overflow-hidden select-none",
        panZoom.canPan && (panZoom.dragging ? "cursor-grabbing" : "cursor-grab"),
      )}
    >
      <div
        className={cn(
          "relative size-full origin-center",
          // Smooth for the zoom buttons, but not while dragging or the image would lag the pointer.
          !panZoom.dragging && "transition-transform duration-200 ease-out",
        )}
        style={{ transform: panZoom.transform }}
      >
        <img
          src={imageUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          onLoad={(e) => {
            setW(e.currentTarget.naturalWidth)
            setH(e.currentTarget.naturalHeight)
          }}
          className="absolute inset-0 size-full object-contain"
        />
      </div>
    </div>
  )
}

function ViewerBody({
  imageUrl,
  onClose,
}: {
  imageUrl: string
  onClose: () => void
}) {
  const [w, setW] = useState(0)
  const [h, setH] = useState(0)
  const panZoom = usePanZoom(w, h)

  const iconButton = "text-white hover:bg-white/15 hover:text-white"

  return (
    <>
      <DialogTitle className="sr-only">Image</DialogTitle>

      <div className="absolute top-0 left-1/2 -translate-x-1/2 flex items-center gap-4 p-3 sm:p-4">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={iconButton}
          aria-label="Zoom out"
          title="Zoom out"
          disabled={!panZoom.canZoomOut}
          onClick={panZoom.zoomOut}
        >
          <ZoomOutIcon aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={iconButton}
          aria-label="Zoom in"
          title="Zoom in"
          disabled={!panZoom.canZoomIn}
          onClick={panZoom.zoomIn}
        >
          <ZoomInIcon aria-hidden="true" />
        </Button>
      </div>

      <div className="absolute top-0 right-0 z-10 flex items-center gap-4 p-3 sm:p-4">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={iconButton}
          aria-label="Close"
          title="Close"
          onClick={onClose}
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>

      {/* The image stage zooms in and out with the dialog; the overlay itself only fades. */}
      <div
        className={cn(
          "min-h-0 flex-1 px-4 py-16 duration-200 sm:px-16",
          "group-data-[open]/popup:animate-in group-data-[open]/popup:zoom-in-95",
          "group-data-[closed]/popup:animate-out group-data-[closed]/popup:zoom-out-95",
        )}
      >
        <ViewerImage
          imageUrl={imageUrl}
          setW={setW}
          setH={setH}
          panZoom={panZoom}
        />
      </div>
    </>
  )
}

/**
 * Full-screen viewer for one photo. Pass the photo to show, or null to close.
 * `onDelete` should reject if the deletion fails; the viewer shows the error and stays open.
 */
export function ImageViewer({
  imageUrl,
  onClose,
}: {
  imageUrl: string | null
  onClose: () => void
}) {
  // Keep showing the last photo while the dialog animates out.
  const [shown, setShown] = useState(imageUrl)
  if (imageUrl && imageUrl !== shown) setShown(imageUrl)

  return (
    <Dialog
      open={imageUrl !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={cn(
          // Override the default centered, max-w-md card so it fills the screen.
          "group/popup top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 ring-0 duration-200 sm:max-w-none",
          // The overlay only fades. Cancel the default zoom here; the image stage does the zooming instead.
          "data-open:[--tw-enter-scale:1]! data-closed:[--tw-exit-scale:1]!",
          "bg-black/95 text-white"
        )}
      >
        {shown && (
          // Keyed so load, zoom, download and delete state resets for each photo.
          <ViewerBody
            key={imageUrl}
            imageUrl={shown}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
