import type { Placement } from "./types"

/** What the tray knows about a sticker before it is placed. */
export type StickerChoice = Pick<
  Placement,
  "source" | "stickerId" | "imageUrl" | "aspect"
>

/** A new copy of a sticker, centred on `x`, `y` (the middle of the surface by default). */
export function createPlacement(
  sticker: StickerChoice,
  x = 0.5,
  y = 0.5
): Placement {
  return {
    ...sticker,
    // Not crypto.randomUUID: it's missing over plain http, e.g. testing on a phone.
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    x,
    y,
    width: 0.25,
    rotation: 0,
  }
}
