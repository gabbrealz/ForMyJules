import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from "react"
import { ImageOffIcon } from "lucide-react"
import { cn } from "cn"

import type { Photo, GalleryMode } from "../types.ts"
import { thumbhashToDataUrl } from "../utils.ts"

import { Checkbox } from "#components/ui/checkbox" 

type LoadState = "loading" | "loaded" | "failed"

function describe(photo: Photo): string {
  if (!photo.takenAt) return "Photo"
  const date = new Date(photo.takenAt)
  if (Number.isNaN(date.getTime())) return "Photo"
  return `Photo taken on ${date.toLocaleDateString(undefined, { dateStyle: "long" })}`
}

interface PhotoTileProps {
  photo: Photo
  onOpen: (photo: Photo) => void
  galleryMode: GalleryMode
  selectedState: [Photo[], Dispatch<SetStateAction<Photo[]>>]
}

export function PhotoTile({ photo, onOpen, galleryMode, selectedState }: PhotoTileProps) {
  const [state, setState] = useState<LoadState>("loading")
  const placeholder = useMemo(
    () => thumbhashToDataUrl(photo.thumbhash),
    [photo.thumbhash],
  )
  const [selected, setSelected] = selectedState

  // A cached image can finish before React attaches onLoad, so check on mount.
  const imageRef = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth > 0) setState("loaded")
  }, [])

  return (
    <button
      type="button"
      onClick={() => onOpen(photo)}
      className={cn(
        "relative block w-full cursor-pointer overflow-hidden bg-muted rounded-xs",
        "hover:-translate-y-1 focus-visible:-translate-y-1.5 transition-transform",
        "outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
      style={{ aspectRatio: `${photo.w} / ${photo.h}` }}
    >
      { galleryMode === "editing" && state === "loaded" &&
        <div onClick={(e) => e.stopPropagation()} className="absolute top-2 left-2 z-1">
          <Checkbox
            checked={selected.find(p => p.id === photo.id) !== undefined}
            onCheckedChange={(checked) => setSelected(prev => checked ? [...prev, photo] : prev.filter(p => p.id !== photo.id))}
            className="size-6 sm:size-8 md:size-10 bg-white border-2 rounded-sm md:rounded-md"
          />
        </div>
      }
      {placeholder && (
        <div
          aria-hidden="true"
          className={cn(
            "absolute inset-0 bg-cover bg-center transition-opacity duration-300",
            // Fades out rather than staying behind, which would show through transparent images.
            state === "loaded" && "opacity-0",
          )}
          style={{ backgroundImage: `url(${placeholder})` }}
        />
      )}
      {state === "failed" ? (
        <div
          role="img"
          aria-label="This photo couldn't be loaded"
          className="absolute inset-0 flex items-center justify-center text-muted-foreground"
        >
          <ImageOffIcon className="size-6" aria-hidden="true" />
        </div>
      ) : (
        <img
          ref={imageRef}
          src={photo.thumbUrl}
          alt={describe(photo)}
          width={photo.w}
          height={photo.h}
          loading="lazy"
          decoding="async"
          onLoad={() => setState("loaded")}
          onError={() => setState("failed")}
          className={cn(
            "absolute inset-0 size-full object-cover transition-opacity duration-300",
            state !== "loaded" && "opacity-0",
          )}
        />
      )}
    </button>
  )
}
