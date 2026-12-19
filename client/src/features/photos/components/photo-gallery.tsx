import { useState, type Dispatch, type SetStateAction } from "react"
import { ImageIcon } from "lucide-react"

import { Button } from "#components/ui/button"
import { useInfiniteScroll } from "../hooks/use-infinite-scroll.ts"
import type { PhotoFeed } from "../hooks/use-photo-feed.ts"
import type { Photo, GalleryMode } from "../types.ts"
import { PhotoGrid } from "./photo-grid.tsx"
import { PhotoViewer } from "./photo-viewer.tsx"

function LoadError({
  message,
  onRetry,
  title,
}: {
  message: string
  onRetry: () => void
  title?: string
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 py-12 text-center"
    >
      {title && <p className="font-heading text-lg font-semibold">{title}</p>}
      <p className="text-sm text-muted-foreground">{message}</p>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}

interface PhotoGalleryProps {
  feed: PhotoFeed
  galleryMode: GalleryMode
  onDelete: (photoId: string) => Promise<void>
  selectedState: [string[], Dispatch<SetStateAction<string[]>>]
}

/** The gallery wall: loads pages from the API as the person scrolls. */
export function PhotoGallery({ feed, galleryMode, onDelete, selectedState }: PhotoGalleryProps) {
  const { photos, hasMore, isLoading, isFetchingMore, error, loadMore } = feed

  // Looked up by id so a deleted photo closes the viewer on its own.
  const [openId, setOpenId] = useState<string | null>(null)
  const openPhoto = photos.find((photo) => photo.id === openId) ?? null
  const handleOpen = (photo: Photo) => setOpenId(photo.id)

  const sentinelRef = useInfiniteScroll<HTMLDivElement>({
    enabled: hasMore && !isLoading && !isFetchingMore && !error,
    onLoadMore: () => void loadMore(),
  })

  if (isLoading) {
    return <PhotoGrid photos={[]} skeletonRows={3} onOpenPhoto={handleOpen} galleryMode={galleryMode} selectedState={selectedState} />
  }

  if (error && photos.length === 0) {
    return (
      <LoadError
        title="Couldn't load the gallery"
        message={error}
        onRetry={() => void loadMore()}
      />
    )
  }

  if (photos.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <ImageIcon
          className="size-10 text-muted-foreground"
          aria-hidden="true"
        />
        <p className="font-heading text-lg font-semibold">No photos yet</p>
        <p className="text-sm text-muted-foreground">
          Photos that get uploaded will show up here.
        </p>
      </div>
    )
  }

  return (
    <>
      <PhotoGrid
        photos={photos}
        skeletonRows={isFetchingMore ? 1 : 0}
        onOpenPhoto={handleOpen}
        galleryMode={galleryMode}
        selectedState={selectedState}
      />
      {/* Triggers the next page when it nears the viewport. */}
      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
      {error ? (
        <LoadError message={error} onRetry={() => void loadMore()} />
      ) : (
        !hasMore && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            You've reached the end.
          </p>
        )
      )}
      <PhotoViewer
        photo={openPhoto}
        onClose={() => setOpenId(null)}
        onDelete={onDelete}
      />
    </>
  )
}
