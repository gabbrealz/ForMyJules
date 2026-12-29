import { useState } from "react"
import { EllipsisIcon, Trash2Icon } from "lucide-react"

import { Button } from "#components/ui/button"
import { Spinner } from "#components/ui/spinner"
import { toast } from "#components/ui/toast"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "#components/ui/popover"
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
import { useInfiniteScroll, type PhotoFeed } from "#features/photos"
import { HttpError } from "#services/http-client"

import type { PhotoBackgroundMode } from "../types"
import { toBackground } from "../constants"
import { BackgroundTile } from "./background-tile"

/** Fetch the next page just before the end of the list scrolls into view. */
const ROOT_MARGIN = "0px 0px 120px 0px"

/**
 * The uploaded part of the background picker, after the built-in options: everyone's uploads, newest
 * first, a page at a time as the list is scrolled. Those who may edit photos can remove one. It
 * renders bare tiles, so put it inside the same grid as the built-in ones (see BackgroundPicker).
 */
export function CloudBackgroundTiles({
  feed,
  selected,
  fallback,
  disabled = false,
  onSelect,
}: {
  /** The uploaded backdrops. Owned by the picker, so that new uploads show up here. */
  feed: PhotoFeed
  selected: PhotoBackgroundMode
  /** Chosen instead when the selected backdrop is removed. */
  fallback: PhotoBackgroundMode
  /** The tiles can be seen but not chosen or removed (group members who aren't the leader). */
  disabled?: boolean
  onSelect: (background: PhotoBackgroundMode) => void
}) {
  const fetching = feed.isLoading || feed.isFetchingMore
  const sentinelRef = useInfiniteScroll<HTMLDivElement>({
    enabled: feed.hasMore && !fetching && !feed.error,
    onLoadMore: () => void feed.loadMore(),
    rootMargin: ROOT_MARGIN,
  })

  /** Kept after the dialog closes so its text doesn't change while it fades out. */
  const [target, setTarget] = useState<PhotoBackgroundMode | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(new Set())

  const options = feed.photos.map((photo) => ({
    background: toBackground(photo),
    thumbUrl: photo.thumbUrl,
    canRemove: photo.canEdit,
  }))
  // The chosen one may be on a page not loaded yet; it is shown first until then.
  if (
    selected.mode === "cloud" &&
    selected.imageUrl &&
    !feed.photos.some((photo) => photo.id === selected.id)
  ) {
    options.unshift({ background: selected, thumbUrl: selected.imageUrl, canRemove: false })
  }

  const handleRemove = async () => {
    if (!target || removing) return

    setRemoving(true)
    try {
      try {
        await feed.remove(target.id)
      } catch (error) {
        // Someone else removed it first, which is what was wanted anyway.
        if (!(error instanceof HttpError && error.status === 404)) throw error
      }
      // In a group the old choice stays selected until the server answers, so hide it by id.
      setRemovedIds((current) => new Set(current).add(target.id))
      if (target.id === selected.id) onSelect(fallback)
      setConfirmOpen(false)
      toast.add({ type: "success", title: "Background removed" })
    } catch (error) {
      toast.add({
        type: "error",
        title: "Couldn't remove the background",
        description: error instanceof HttpError ? error.message : "Check your connection and try again.",
      })
    } finally {
      setRemoving(false)
    }
  }

  return (
    <>
      {options
        .filter(({ background }) => !removedIds.has(background.id))
        .map(({ background, thumbUrl, canRemove }) => (
          <BackgroundTile
            key={background.id}
            label={background.label}
            selected={background.id === selected.id}
            disabled={disabled}
            onClick={() => onSelect(background)}
            thumbnail={<img src={thumbUrl} alt="" loading="lazy" className="size-full object-cover" />}
            // Beside the tile's button rather than inside it: buttons can't be nested.
            overlay={
              canRemove && !disabled && (
                <TileMenu
                  label={background.label}
                  onRemove={() => {
                    setTarget(background)
                    setConfirmOpen(true)
                  }}
                />
              )
            }
          />
        ))}

      {fetching && (
        <div role="status" className="col-span-full flex justify-center p-2">
          <Spinner />
          <span className="sr-only">Loading backgrounds</span>
        </div>
      )}
      {feed.error && (
        <div role="alert" className="col-span-full flex items-center justify-center gap-2 text-sm text-destructive">
          <span>Couldn't load your backgrounds.</span>
          <Button type="button" size="sm" variant="outline" onClick={() => void feed.loadMore()}>
            Try again
          </Button>
        </div>
      )}
      <div ref={sentinelRef} aria-hidden="true" className="col-span-full h-px" />

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!removing) setConfirmOpen(open)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove "{target?.label}"?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be permanently removed for everyone. This can't be undone.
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
    </>
  )
}

/** The "…" in the corner of an uploaded backdrop. */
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
            className="absolute top-1.5 right-1.5"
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
