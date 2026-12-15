import { PenLineIcon, EyeIcon } from "lucide-react"

import { Button } from "#components/ui/button"

import { type GalleryMode } from "../types"

interface SwitchGalleryModeButtonProps {
  galleryMode: GalleryMode
  setGalleryMode: (v: GalleryMode) => void
}

export function SwitchGalleryModeButton({ galleryMode, setGalleryMode }: SwitchGalleryModeButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      className="w-36 flex justify-around rounded-full"
      onClick={() => setGalleryMode(galleryMode === "viewing" ? "editing" : "viewing")}
    >
      {galleryMode === "editing"
        ? <><EyeIcon /> Back to View </>
        : <><PenLineIcon /> Enable Editing</>
      }
    </Button>
  )
}
