import { Button } from "#components/ui/button"
import { Spinner } from "#components/ui/spinner"
import { useInfiniteScroll, usePhotoFeed, type Photo } from "#features/photos"

import type { PhotoBackgroundMode } from "../types"
import { AddBackgroundTile } from "./add-background-tile"
import { BackgroundTile } from "./background-tile"

const PAGE_SIZE = 8
/** Fetch the next page just before the end of the list scrolls into view. */
const ROOT_MARGIN = "0px 0px 120px 0px"

function toBackground(photo: Photo): PhotoBackgroundMode {
  return {
    id: photo.id,
    mode: "cloud",
    label: photo.label ?? "Background",
    imageUrl: photo.fullUrl,
  }
}

/**
 * The uploaded part of the background picker, after the built-in options: the "Add background" tile,
 * then everyone's uploads, newest first, a page at a time as the list is scrolled. It renders bare
 * tiles, so put it inside the same grid as the built-in ones (see BackgroundPicker).
 */
export function CloudBackgroundTiles({
  selected,
  disabled = false,
  canAdd = true,
  onSelect,
}: {
  selected: PhotoBackgroundMode
  /** The tiles can be seen but not chosen (group members who aren't the leader). */
  disabled?: boolean
  /** Whether to offer the upload tile. It is also hidden from those who may not upload. */
  canAdd?: boolean
  onSelect: (background: PhotoBackgroundMode) => void
}) {
  const feed = usePhotoFeed({ kind: "photobooth-bg", pageSize: PAGE_SIZE })
  const fetching = feed.isLoading || feed.isFetchingMore
  const sentinelRef = useInfiniteScroll<HTMLDivElement>({
    enabled: feed.hasMore && !fetching && !feed.error,
    onLoadMore: () => void feed.loadMore(),
    rootMargin: ROOT_MARGIN,
  })

  const options = feed.photos.map((photo) => ({
    background: toBackground(photo),
    thumbUrl: photo.thumbUrl,
  }))
  // The chosen one may be on a page not loaded yet; it is shown first until then.
  if (
    selected.mode === "cloud" &&
    selected.imageUrl &&
    !feed.photos.some((photo) => photo.id === selected.id)
  ) {
    options.unshift({ background: selected, thumbUrl: selected.imageUrl })
  }

  return (
    <>
      {canAdd && (
        <AddBackgroundTile
          onAdded={(photo) => {
            feed.prepend([photo])
            onSelect(toBackground(photo))
          }}
        />
      )}

      {options.map(({ background, thumbUrl }) => (
        <BackgroundTile
          key={background.id}
          label={background.label}
          selected={background.id === selected.id}
          disabled={disabled}
          onClick={() => onSelect(background)}
          thumbnail={
            <img src={thumbUrl} alt="" loading="lazy" className="size-full object-cover" />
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
    </>
  )
}
