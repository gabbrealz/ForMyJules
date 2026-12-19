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
