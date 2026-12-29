import type { Placement } from "./types"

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
