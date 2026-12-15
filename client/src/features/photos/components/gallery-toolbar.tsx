import { useState, useEffect, useRef } from "react"
import { cn } from "cn"

import type { Photo, GalleryMode } from "../types.ts"
import { UploadPhotosButton } from "./upload-photos-button.tsx"
import { SwitchGalleryModeButton } from "./switch-gallery-mode-button.tsx"

export function GalleryToolbar({
  galleryMode,
  setGalleryMode,
  canUpload,
  onUploaded,
}: {
  /** Guests are view-only, so they get no upload button. */
  galleryMode: GalleryMode
  setGalleryMode: (v: GalleryMode) => void
  canUpload: boolean
  onUploaded?: (photos: Photo[]) => void
}) {
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setScrolled(!entry.isIntersecting)
      },
      { threshold: 0 },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <div ref={sentinelRef} aria-hidden className="h-px w-full" />
      <div
        role="toolbar"
        aria-label="Gallery actions"
        className={cn(
          "z-10 sticky top-16 md:top-2 ml-auto mb-6 w-fit px-6 py-2 flex items-center justify-center gap-2 rounded-full shadow-sm bg-muted",
          scrolled ? "" : "sm:justify-end"
        )}
      >
        <SwitchGalleryModeButton galleryMode={galleryMode} setGalleryMode={setGalleryMode} />
        { canUpload && <UploadPhotosButton onUploaded={onUploaded} /> }
      </div>
    </>
  )
}
