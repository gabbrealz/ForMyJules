import { drawBackdrop, type Backdrop } from "../background/backdrop"
import { PHOTO_ASPECT } from "../constants"
import { layerRoster } from "./layer-roster"
import { getFrameMetrics, type FrameCell } from "../render-frame"
import type { PhotoLayout } from "../types"
import type { BoothScene } from "../session/types"

/** Width of one cell in the step 3 preview, in canvas pixels. The frame itself uses larger cells. */
const PREVIEW_CELL_WIDTH = 480

/** Everyone's decoded stills: member id -> one image per shot (undefined where one is missing). */
export type GroupImages = ReadonlyMap<number, readonly (HTMLImageElement | undefined)[]>

/**
 * What goes behind the people: the leader's backdrop (null for none) and the filter's CSS. The
 * stills already have the filter burned in, so the filter is only used on the backdrop, which is
 * not part of them.
 */
export type GroupLook = { backdrop: Backdrop | null; filter: string }

/** The backdrop in a box, filtered like the photos. */
function drawLookBackdrop(
  context: CanvasRenderingContext2D,
  look: GroupLook,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  if (!look.backdrop) return
  context.save()
  context.filter = look.filter
  drawBackdrop(context, look.backdrop, x, y, width, height)
  context.restore()
}

/** Decodes a still from its object URL. Resolves to the same image for a URL it has seen. */
export async function loadStillImage(
  url: string,
  cache: Map<string, HTMLImageElement>,
): Promise<HTMLImageElement> {
  const cached = cache.get(url)
  if (cached) return cached
  const image = new Image()
  image.src = url
  await image.decode()
  cache.set(url, image)
  return image
}

/** Draws `image` into the box, filling it and cropping the overflow around the centre. */
function drawCover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const boxAspect = width / height
  const imageAspect = image.naturalWidth / image.naturalHeight
  let sw = image.naturalWidth
  let sh = image.naturalHeight
  if (imageAspect > boxAspect) sw = sh * boxAspect
  else sh = sw / boxAspect
  const sx = (image.naturalWidth - sw) / 2
  const sy = (image.naturalHeight - sh) / 2
  context.drawImage(image, sx, sy, sw, sh, x, y, width, height)
}

/**
 * Draws everyone's picture for one shot into `cell`. Shared by the whole frame and the single-cell
 * preview, so a cell looks the same in both.
 *
 * `roster` is the people in the round, in join order. `layerOrder` is the leader's order
 * (`config.layerOrder`): people missing from it go after the others, in join order.
 *
 * - 'one-scene': one backdrop behind everyone, then the cutouts layered on top of each other, the
 *   first in the order at the back, the last at the front. Where each person stands comes from
 *   their own still, not from here.
 * - 'separate-cells': the cell is split into side-by-side parts, one per person, left to right in
 *   the order. Each part has the backdrop of its own, like a photo of its own.
 */
function drawGroupCell(
  context: CanvasRenderingContext2D,
  cell: FrameCell,
  shot: number,
  scene: BoothScene,
  roster: readonly number[],
  layerOrder: readonly number[],
  images: GroupImages,
  look: GroupLook,
) {
  const orderedRoster = layerRoster(roster, layerOrder)

  if (scene === "one-scene") {
    drawLookBackdrop(context, look, cell.x, cell.y, cell.width, cell.height)
    for (const id of orderedRoster) {
      const image = images.get(id)?.[shot]
      if (image) context.drawImage(image, cell.x, cell.y, cell.width, cell.height)
    }
    return
  }

  const part = cell.width / orderedRoster.length
  orderedRoster.forEach((id, index) => {
    const image = images.get(id)?.[shot]
    if (!image) return
    context.save()
    context.beginPath()
    context.rect(cell.x + index * part, cell.y, part, cell.height)
    context.clip()
    drawLookBackdrop(context, look, cell.x + index * part, cell.y, part, cell.height)
    drawCover(context, image, cell.x + index * part, cell.y, part, cell.height)
    context.restore()
  })
}

/**
 * Draws the group's frame, from everyone's stills and the leader's frame colour. Every screen runs
 * this with the same inputs, so every screen draws the same picture, and the one that saves it
 * saves exactly what everyone saw.
 *
 * - 'one-scene': in each cell the cutouts are layered on top of each other, the first in
 *   `layerOrder` at the back, the last at the front.
 * - 'separate-cells': each cell is split into side-by-side parts, one per person, left to right
 *   in `layerOrder`.
 *
 * `roster` is in join order; with an empty `layerOrder` that order is used. See `drawGroupCell`.
 *
 * Resizing the canvas clears it, so every call redraws from scratch.
 */
export function renderGroupFrame(
  canvas: HTMLCanvasElement,
  layout: PhotoLayout,
  scene: BoothScene,
  roster: readonly number[],
  layerOrder: readonly number[],
  images: GroupImages,
  color: string,
  look: GroupLook,
) {
  const { width, height, cells } = getFrameMetrics(layout)
  canvas.width = width
  canvas.height = height

  const context = canvas.getContext("2d")
  if (!context) return

  context.fillStyle = color
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = "high"

  cells.forEach((cell, shot) => {
    drawGroupCell(context, cell, shot, scene, roster, layerOrder, images, look)
  })
}

/**
 * Draws one shot's cell on its own, in the frame colour, at the same 4:3 as a frame cell. Used by
 * the photos step to show the group's picture for each shot as the stills arrive. Smaller than the
 * frame's cells, since it is only a preview. Resizing the canvas clears it, so every call redraws
 * from scratch.
 */
export function renderGroupCell(
  canvas: HTMLCanvasElement,
  shot: number,
  scene: BoothScene,
  roster: readonly number[],
  layerOrder: readonly number[],
  images: GroupImages,
  color: string,
  look: GroupLook,
) {
  const width = PREVIEW_CELL_WIDTH
  const height = Math.round(width / PHOTO_ASPECT)
  canvas.width = width
  canvas.height = height

  const context = canvas.getContext("2d")
  if (!context) return

  context.fillStyle = color
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = "high"

  drawGroupCell(context, { x: 0, y: 0, width, height }, shot, scene, roster, layerOrder, images, look)
}
