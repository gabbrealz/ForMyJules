import type { LocalSticker } from "./constants"
import type { Placement } from "./types"

/** A new copy of a bundled sticker, in the middle of the surface. */
export function createLocalPlacement(sticker: LocalSticker): Placement {
  return {
    // Not crypto.randomUUID: it's missing over plain http, e.g. testing on a phone.
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    source: "local",
    stickerId: sticker.id,
    imageUrl: sticker.imageUrl,
    x: 0.5,
    y: 0.5,
    width: 0.25,
    aspect: sticker.aspect,
    rotation: 0,
  }
}
