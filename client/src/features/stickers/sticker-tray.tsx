import { useRef, useState, type PointerEvent, type RefObject } from "react"
import { createPortal } from "react-dom"
import { cn } from "cn"
import { EllipsisIcon, Trash2Icon } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "#components/ui/alert-dialog"
import { Button } from "#components/ui/button"
import { PickerTile } from "#components/picker-tile"
import { Popover, PopoverContent, PopoverTrigger } from "#components/ui/popover"
import { Spinner } from "#components/ui/spinner"
import { toast } from "#components/ui/toast"
import { canManagePhotos, useRequiredUser } from "#features/auth"
import { useInfiniteScroll, usePhotoFeed } from "#features/photos"
import { HttpError } from "#services/http-client"

import { AddStickerTile } from "./add-sticker-tile"
import { LOCAL_STICKERS } from "./constants"
import { createPlacement, type StickerChoice } from "./placement"
import type { Placement } from "./types"

/** How far the pointer travels before a press counts as a drag. */
const DRAG_THRESHOLD_PX = 8

/** A close, soft shadow. The frame's version is in draw-stickers.ts. */
const STICKER_SHADOW = "drop-shadow-[0_1px_3px_rgba(0,0,0,0.4)]"

type TrayItem = StickerChoice & { label: string; thumbUrl: string }

type Ghost = { imageUrl: string; x: number; y: number }

type StickerTrayProps = {
  /** The element stickers can be dragged onto. */
  surfaceRef: RefObject<HTMLElement | null>
  disabled?: boolean
  onAdd: (placement: Placement) => void
  /** A cloud sticker was deleted, so placed copies of it should go too. */
  onDeleted: (stickerId: string) => void
}

const LOCAL_ITEMS: TrayItem[] = LOCAL_STICKERS.map((sticker) => ({
  source: "local",
  stickerId: sticker.id,
  imageUrl: sticker.imageUrl,
  thumbUrl: sticker.imageUrl,
  aspect: sticker.aspect,
  label: sticker.label,
}))

/**
 * Local stickers, then uploaded ones, in one row. Tap one to add it in the middle, or drag it onto
 * the surface. The row scrolls sideways, so on touch screens an up or down drag moves the sticker.
 */
export function StickerTray({
  surfaceRef,
  disabled = false,
  onAdd,
  onDeleted,
}: StickerTrayProps) {
  const user = useRequiredUser()
  const feed = usePhotoFeed({ kind: "sticker" })

  const fetching = feed.isLoading || feed.isFetchingMore
  const sentinelRef = useInfiniteScroll<HTMLDivElement>({
    enabled: feed.hasMore && !fetching && !feed.error,
    onLoadMore: () => void feed.loadMore(),
  })

  const pressRef = useRef<{ pointerId: number; x: number; y: number } | null>(null)
  const draggedRef = useRef(false)
  const [ghost, setGhost] = useState<Ghost | null>(null)

  /** Kept after the dialog closes so its text doesn't change while it fades out. */
  const [target, setTarget] = useState<TrayItem | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [removing, setRemoving] = useState(false)

  const cloudItems = feed.photos.map((photo) => ({
    source: "cloud" as const,
    stickerId: photo.id,
    imageUrl: photo.fullUrl,
    thumbUrl: photo.thumbUrl,
    aspect: photo.w / photo.h,
    label: photo.label ?? "Sticker",
    canRemove: photo.canEdit,
  }))
  const items = [
    ...LOCAL_ITEMS.map((item) => ({ ...item, canRemove: false })),
    ...cloudItems,
  ]

  const press = (event: PointerEvent<HTMLButtonElement>) => {
    draggedRef.current = false
    if (event.button !== 0) return
    pressRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const move = (event: PointerEvent, item: TrayItem) => {
    const start = pressRef.current
    if (!start || start.pointerId !== event.pointerId) return
    const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y)
    if (!draggedRef.current && distance < DRAG_THRESHOLD_PX) return
    draggedRef.current = true
    setGhost({ imageUrl: item.thumbUrl, x: event.clientX, y: event.clientY })
  }

  const release = (event: PointerEvent, item: TrayItem) => {
    if (pressRef.current?.pointerId !== event.pointerId) return
    pressRef.current = null
    setGhost(null)

    const surface = surfaceRef.current
    if (!draggedRef.current || !surface) return
    const rect = surface.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = (event.clientY - rect.top) / rect.height
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) add(item, x, y)
  }

  const cancel = () => {
    pressRef.current = null
    setGhost(null)
  }

  const add = (item: TrayItem, x?: number, y?: number) => {
    const { source, stickerId, imageUrl, aspect } = item
    onAdd(createPlacement({ source, stickerId, imageUrl, aspect }, x, y))
  }

  const handleRemove = async () => {
    if (!target || removing) return

    setRemoving(true)
    try {
      try {
        await feed.remove(target.stickerId)
      } catch (error) {
        // Someone else removed it first, which is what was wanted anyway.
        if (!(error instanceof HttpError && error.status === 404)) throw error
      }
      onDeleted(target.stickerId)
      setConfirmOpen(false)
      toast.add({ type: "success", title: "Sticker removed" })
    } catch (error) {
      toast.add({
        type: "error",
        title: "Couldn't remove the sticker",
        description:
          error instanceof HttpError ? error.message : "Check your connection and try again.",
      })
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">Stickers</p>

      <div className={cn(
        "grid auto-rows-max grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] content-start gap-2 p-2",
        "max-h-[35svh] overflow-y-auto rounded-lg border @xl:max-h-none @xl:overflow-visible @xl:border-0"
      )}>
        {canManagePhotos(user) && (
          <div className="w-26 shrink-0">
            <AddStickerTile disabled={disabled} onAdded={(photo) => feed.prepend([photo])} />
          </div>
        )}

        {items.map((item) => (
          <div key={`${item.source}-${item.stickerId}`} className="w-26 shrink-0">
            <PickerTile
              label={item.label}
              disabled={disabled}
              aria-label={`Add ${item.label}`}
              onPointerDown={press}
              onPointerMove={(event) => move(event, item)}
              onPointerUp={(event) => release(event, item)}
              onPointerCancel={cancel}
              // Taps and the keyboard. A click that ends a drag is ignored.
              onClick={() => {
                if (!draggedRef.current) add(item)
                draggedRef.current = false
              }}
              hasRipple={false}
              // No grey wash or ripple: the sticker itself reacts instead.
              className="touch-pan-x border-transparent bg-transparent p-0 select-none before:hidden [-webkit-touch-callout:none]"
              thumbnail={
                <img
                  src={item.thumbUrl}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  // Resting below full size leaves room to grow without clipping.
                  className={cn(
                    "size-full scale-90 object-contain",
                    STICKER_SHADOW,
                    "motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out",
                    "group-hover/button:scale-100 group-focus-visible/button:scale-100 group-active/button:scale-95"
                  )}
                />
              }
              // Beside the tile's button rather than inside it: buttons can't be nested.
              overlay={
                item.canRemove &&
                !disabled && (
                  <TileMenu
                    label={item.label}
                    onRemove={() => {
                      setTarget(item)
                      setConfirmOpen(true)
                    }}
                  />
                )
              }
            />
          </div>
        ))}

        {fetching && (
          <div role="status" className="grid w-26 shrink-0 place-items-center">
            <Spinner />
            <span className="sr-only">Loading stickers</span>
          </div>
        )}
        <div ref={sentinelRef} aria-hidden="true" className="w-px shrink-0" />
      </div>

      {feed.error && (
        <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
          <span>Couldn&apos;t load the uploaded stickers.</span>
          <Button type="button" size="sm" variant="outline" onClick={() => void feed.loadMore()}>
            Try again
          </Button>
        </div>
      )}

      {ghost &&
        createPortal(
          <img
            src={ghost.imageUrl}
            alt=""
            className={cn(
              "pointer-events-none fixed z-50 size-20 -translate-x-1/2 -translate-y-1/2 object-contain opacity-80",
              STICKER_SHADOW
            )}
            style={{ left: ghost.x, top: ghost.y }}
          />,
          document.body
        )}

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!removing) setConfirmOpen(open)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove &quot;{target?.label}&quot;?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be removed for everyone. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={removing}
              aria-busy={removing}
              onClick={() => void handleRemove()}
            >
              {removing ? <Spinner /> : <Trash2Icon />}
              {removing ? "Removing…" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** The "…" in the corner of an uploaded sticker. */
function TileMenu({ label, onRemove }: { label: string; onRemove: () => void }) {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            aria-label={`Options for ${label}`}
            // The pseudo-element widens the small button to a 44px touch target.
            className="absolute top-1.5 right-1.5 after:absolute after:-top-1 after:-right-1 after:-bottom-4 after:-left-4"
          >
            <EllipsisIcon />
          </Button>
        }
      />
      <PopoverContent className="w-fit p-0.5">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="flex gap-2 p-4"
          onClick={() => {
            setOpen(false)
            onRemove()
          }}
        >
          <Trash2Icon /> Remove
        </Button>
      </PopoverContent>
    </Popover>
  )
}
