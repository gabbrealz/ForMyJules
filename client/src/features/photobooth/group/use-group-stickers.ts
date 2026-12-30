import { useCallback, useMemo, useState } from "react"

import { useStickerImages, type Placement } from "#features/stickers"

import { useBoothSessionContext } from "../session/booth-session-context"
import type { BoothStickerPatch } from "../session/types"

/** Same limit as the server's. */
const MAX_STICKERS = 20
const NONE: Placement[] = []

/** My change to one sticker that the booth state may not show yet. */
type Local = {
  id: string
  patch: BoothStickerPatch
  /** The state version it was sent at. Null while I'm still dragging. */
  sentAt: number | null
}

/**
 * The group frame's stickers. While I drag one, other people's changes to it are ignored, and mine
 * is sent when I let go. It stays on my screen until the next state arrives.
 */
export function useGroupStickers(locked: boolean) {
  const { state, actions } = useBoothSessionContext()
  const [local, setLocal] = useState<Local | null>(null)
  const [error, setError] = useState<string | null>(null)

  const version = state?.v ?? 0
  const shared = state?.stickers ?? NONE
  // Once editing is locked, only what everyone else has counts.
  const mine =
    !locked && local && (local.sentAt === null || local.sentAt === version)
      ? local
      : null

  const placements = useMemo(
    () =>
      mine
        ? shared.map((item) =>
            item.id === mine.id ? { ...item, ...mine.patch } : item
          )
        : shared,
    [shared, mine]
  )

  const handleLoadError = useCallback(() => {
    setError("Couldn't load a sticker. Delete it from the frame to continue.")
  }, [])
  const { images, ready } = useStickerImages(placements, handleLoadError)

  return {
    placements,
    images,
    ready,
    error: ready ? null : error,
    full: shared.length >= MAX_STICKERS,

    add: actions.addSticker,
    remove: actions.removeSticker,
    bringToFront: actions.stickerToFront,

    /** Removes every copy of a sticker that was deleted from the library. */
    removeDeleted: (stickerId: string) => {
      for (const item of shared) {
        if (item.stickerId === stickerId) actions.removeSticker(item.id)
      }
    },

    update: (id: string, changes: BoothStickerPatch, dragging: boolean) => {
      const patch = { ...(mine?.id === id ? mine.patch : {}), ...changes }
      if (!dragging) actions.updateSticker(id, patch)
      setLocal({ id, patch, sentAt: dragging ? null : version })
    },

    endDrag: (id: string) => {
      // A tap that didn't move anything has nothing to send.
      if (local?.id !== id || local.sentAt !== null) return
      actions.updateSticker(id, local.patch)
      setLocal({ ...local, sentAt: version })
    },
  }
}
