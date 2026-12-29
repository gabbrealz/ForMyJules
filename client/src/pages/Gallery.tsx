import { useState, useEffect } from "react"

import { canManagePhotos, useRequiredUser } from "#features/auth"
import { GalleryToolbar, PhotoGallery, usePhotoFeed, type Photo, type GalleryMode } from "#features/photos"
import { usePageTitle } from "#hooks/use-page-title"
import { PageShell } from "#layouts/page-shell"

/** How many delete requests run at the same time in a bulk delete. */
const DELETE_CONCURRENCY = 3

export default function Gallery() {
  usePageTitle("Gallery")
  const [galleryMode, setGalleryMode] = useState<GalleryMode>("viewing")

  const selectedState = useState<Photo[]>([])
  const [_, setSelected] = selectedState

  const user = useRequiredUser()
  const feed = usePhotoFeed()
  const { remove } = feed

  const canManage = canManagePhotos(user)
  const mode: GalleryMode = canManage ? galleryMode : "viewing"

  useEffect(() => {
    if (galleryMode === "viewing") setSelected([])
  }, [galleryMode])

  /** Resolves once every request has finished, with the photos that couldn't be deleted. */
  const removeMany = async (photos: Photo[]) => {
    const failed: Photo[] = []
    let next = 0
    const worker = async () => {
      while (next < photos.length) {
        const photo = photos[next++]
        try {
          await remove(photo.id)
        } catch {
          failed.push(photo)
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(DELETE_CONCURRENCY, photos.length) }, worker))
    return failed
  }

  return (
    <PageShell title="Gallery" subtitle="Where our memories are frozen in time.">
      {canManage && (
        <GalleryToolbar
          galleryMode={mode}
          setGalleryMode={setGalleryMode}
          selectedState={selectedState}
          onDelete={removeMany}
          canUpload={canManage}
          onUploaded={feed.prepend}
        />
      )}
      <PhotoGallery
        feed={feed}
        galleryMode={mode}
        selectedState={selectedState}
        onDelete={(photo: Photo) => remove(photo.id)}
      />
    </PageShell>
  )
}
