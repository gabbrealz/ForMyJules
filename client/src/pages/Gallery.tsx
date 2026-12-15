import { useState, useEffect } from "react"

import { canManagePhotos, useRequiredUser } from "#features/auth"
import { GalleryToolbar, PhotoGallery, usePhotoFeed, type GalleryMode } from "#features/photos"
import { usePageTitle } from "#hooks/use-page-title"
import { PageShell } from "#layouts/page-shell"

export default function Gallery() {
  usePageTitle("Gallery")
  const [galleryMode, setGalleryMode] = useState<GalleryMode>("viewing")

  const selectedState = useState<string[]>([])
  const [_, setSelected] = selectedState

  const user = useRequiredUser()
  const feed = usePhotoFeed()

  useEffect(() => {
    if (galleryMode === "viewing") setSelected([])
  }, [galleryMode])

  return (
    <PageShell title="Gallery" subtitle="Where our memories are frozen in time.">
      <GalleryToolbar
        galleryMode={galleryMode}
        setGalleryMode={setGalleryMode}
        canUpload={canManagePhotos(user)}
        onUploaded={feed.prepend}
      />
      <PhotoGallery feed={feed} galleryMode={galleryMode} selectedState={selectedState} />
    </PageShell>
  )
}
