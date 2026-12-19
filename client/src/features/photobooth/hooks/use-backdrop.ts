import { useEffect, useMemo, useState } from "react"

import { loadBackdropImage, type Backdrop } from "../background/backdrop"
import type { PhotoBackgroundMode } from "../types"

/**
 * The backdrop for a background choice, ready to draw (see background/backdrop.ts). Null for
 * 'origin' (no backdrop), while an image is still loading, and if it can't be loaded.
 *
 * `isLoading` is true only while an image is on its way, so something that exports a picture
 * (saving the frame) can wait for it instead of leaving the backdrop out.
 */
export function useBackdrop(mode: PhotoBackgroundMode | undefined): {
  backdrop: Backdrop | null
  isLoading: boolean
} {
  const color = mode?.mode === "color" ? (mode.color ?? "#000000") : null
  const imageUrl =
    mode && mode.mode !== "origin" && mode.mode !== "color" ? mode.imageUrl : undefined

  // Which address the loaded image belongs to, so a stale result is never shown for a new choice.
  const [loaded, setLoaded] = useState<{
    url: string
    image: HTMLImageElement | null
  } | null>(null)

  useEffect(() => {
    if (!imageUrl) return
    let cancelled = false
    loadBackdropImage(imageUrl)
      .then((image) => {
        if (!cancelled) setLoaded({ url: imageUrl, image })
      })
      .catch((error) => {
        console.warn(error)
        if (!cancelled) setLoaded({ url: imageUrl, image: null })
      })
    return () => {
      cancelled = true
    }
  }, [imageUrl])

  const image = imageUrl && loaded?.url === imageUrl ? loaded.image : null
  const isLoading = !!imageUrl && loaded?.url !== imageUrl

  const backdrop = useMemo<Backdrop | null>(() => {
    if (color !== null) return { kind: "color", color }
    return image ? { kind: "image", image } : null
  }, [color, image])

  return { backdrop, isLoading }
}
