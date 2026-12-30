// The backdrop that goes behind a cutout: a plain colour or an image. Shared by the solo photo
// capture and by everything in the group booth that draws a picture (the live stage, the cells in
// the photos step, the final frame), so a backdrop looks the same wherever it is drawn.
//
// It is never part of a camera picture. A cutout is sent and stored with transparency, and the
// backdrop is put behind it where it is drawn.

export type Backdrop =
  | { kind: "color"; color: string }
  | { kind: "image"; image: HTMLImageElement }

const images = new Map<string, Promise<HTMLImageElement>>()

/**
 * Loads a backdrop image once and shares it. `crossOrigin` is set so a canvas that draws it can
 * still be exported (saved or downloaded); an image host that doesn't allow that fails here.
 */
export function loadBackdropImage(url: string): Promise<HTMLImageElement> {
  let pending = images.get(url)
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.crossOrigin = "anonymous"
      image.onload = () => resolve(image)
      image.onerror = () => {
        images.delete(url) // a later attempt may work
        reject(new Error(`Couldn't load the background image ${url}`))
      }
      image.src = url
    })
    images.set(url, pending)
  }
  return pending
}

/** An elliptical gradient over the box. The center and radii are fractions of the box. */
function fillEllipse(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  [centerX, centerY]: [number, number],
  [radiusX, radiusY]: [number, number],
  stops: [number, string][],
) {
  context.save()
  context.translate(centerX * width, centerY * height)
  context.scale(radiusX * width, radiusY * height)
  // A unit circle, stretched into the ellipse by the scale.
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1)
  for (const [offset, color] of stops) gradient.addColorStop(offset, color)
  context.fillStyle = gradient
  context.fillRect(-centerX / radiusX, -centerY / radiusY, 1 / radiusX, 1 / radiusY)
  context.restore()
}

/**
 * The studio lighting over a colour backdrop in a live preview, over a `width` x `height` canvas.
 * A canvas copy of the CSS gradients in components/camera-preview.tsx: keep the two in step.
 * Photos keep the flat colour.
 */
export function drawStudioLight(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  const white = (alpha: number) => `rgba(255, 255, 255, ${alpha})`
  const black = (alpha: number) => `rgba(0, 0, 0, ${alpha})`
  const shadow: [number, string][] = [[0, black(0.28)], [0.55, black(0.08)], [1, black(0)]]

  // Bottom layer first (CSS lists the top one first): the two shadow pools.
  fillEllipse(context, width, height, [1, 1], [0.42, 0.32], shadow)
  fillEllipse(context, width, height, [0, 1], [0.42, 0.32], shadow)

  // A gentle full-height lift.
  const lift = context.createLinearGradient(0, 0, 0, height)
  lift.addColorStop(0, white(0.09))
  lift.addColorStop(0.55, white(0.04))
  lift.addColorStop(1, white(0.01))
  context.fillStyle = lift
  context.fillRect(0, 0, width, height)

  // A wide overhead light cone.
  fillEllipse(context, width, height, [0.5, 0], [1.35, 1.1], [
    [0, white(0.22)],
    [0.52, white(0.09)],
    [1, white(0.02)],
  ])
}

/**
 * Fills the box with the backdrop (an image fills it and is cropped around the centre, like
 * `object-fit: cover`). The canvas `filter` in force applies to it, so the backdrop is filtered
 * like the people in front of it. Does nothing for a null backdrop.
 */
export function drawBackdrop(
  context: CanvasRenderingContext2D,
  backdrop: Backdrop | null,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  if (!backdrop) return

  context.save()
  context.beginPath()
  context.rect(x, y, width, height)
  context.clip()

  if (backdrop.kind === "color") {
    context.fillStyle = backdrop.color
    context.fillRect(x, y, width, height)
  } else {
    const { image } = backdrop
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
    const drawWidth = image.naturalWidth * scale
    const drawHeight = image.naturalHeight * scale
    context.drawImage(
      image,
      x + (width - drawWidth) / 2,
      y + (height - drawHeight) / 2,
      drawWidth,
      drawHeight,
    )
  }

  context.restore()
}
