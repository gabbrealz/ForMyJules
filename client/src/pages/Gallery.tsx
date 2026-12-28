import { useState, useEffect } from "react"

import { canManagePhotos, useRequiredUser } from "#features/auth"
import { GalleryToolbar, PhotoGallery, usePhotoFeed, type Photo, type GalleryMode } from "#features/photos"
import { usePageTitle } from "#hooks/use-page-title"
import { PageShell } from "#layouts/page-shell"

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

  return (
    <PageShell title="Gallery" subtitle="Where our memories are frozen in time.">
      {canManage && (
        <GalleryToolbar
          galleryMode={mode}
          setGalleryMode={setGalleryMode}
          selectedState={selectedState}
          onDelete={(photos: Photo[]) => Promise.resolve(photos.forEach(photo => remove(photo.id)))}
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
