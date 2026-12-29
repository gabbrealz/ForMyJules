import { useEffect, useState } from "react"

import type { Placement } from "./types"

const cache = new Map<string, Promise<HTMLImageElement>>()

function loadStickerImage(url: string) {
  let pending = cache.get(url)
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      // Without this a cloud image taints the canvas, and saving or downloading fails.
      image.crossOrigin = "anonymous"
      image.onload = () => resolve(image)
      image.onerror = () => {
        cache.delete(url) // allows a retry
        reject(new Error("Couldn't load a sticker image"))
      }
      image.src = url
    })
    cache.set(url, pending)
  }
  return pending
}

/** The images for the placements, keyed by URL. `ready` once every one of them has loaded. */
export function useStickerImages(placements: Placement[]) {
  const [images, setImages] = useState<ReadonlyMap<string, HTMLImageElement>>(
    () => new Map()
  )
  const [failedUrls, setFailedUrls] = useState<ReadonlySet<string>>(
    () => new Set()
  )

  useEffect(() => {
    let cancelled = false

    for (const { imageUrl } of placements) {
      loadStickerImage(imageUrl)
        .then((image) => {
          if (cancelled) return
          setImages((current) =>
            current.get(imageUrl) === image
              ? current
              : new Map(current).set(imageUrl, image)
          )
        })
        .catch(() => {
          if (cancelled) return
          setFailedUrls((current) => new Set(current).add(imageUrl))
        })
    }

    return () => {
      cancelled = true
    }
  }, [placements])

  const ready = placements.every(({ imageUrl }) => images.has(imageUrl))
  const failed =
    !ready && placements.some(({ imageUrl }) => failedUrls.has(imageUrl))

  return { images, ready, failed }
}
