import type { Placement } from "./types"

/** The shadow under each placed sticker. */
const SHADOW_COLOR = "rgba(0, 0, 0, 0.4)"

/** Draws the placed stickers onto a `width` x `height` surface, first one at the bottom. */
export function drawStickers(
  context: CanvasRenderingContext2D,
  placements: Placement[],
  images: ReadonlyMap<string, HTMLImageElement>,
  width: number,
  height: number
) {
  for (const sticker of placements) {
    const image = images.get(sticker.imageUrl)
    if (!image) continue

    const stickerWidth = sticker.width * width
    const stickerHeight = stickerWidth / sticker.aspect

    context.save()
    context.translate(sticker.x * width, sticker.y * height)
    context.rotate((sticker.rotation * Math.PI) / 180)
    // Sized from the surface, so it looks the same at any size. Canvas shadows
    // ignore the rotation, so every sticker is lit from the same side.
    context.shadowColor = SHADOW_COLOR
    context.shadowBlur = width * 0.016
    context.shadowOffsetY = width * 0.004
    context.drawImage(
      image,
      -stickerWidth / 2,
      -stickerHeight / 2,
      stickerWidth,
      stickerHeight
    )
    context.restore()
  }
}
