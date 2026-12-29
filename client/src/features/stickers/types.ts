/**
 * A sticker placed on a surface (a photobooth frame, or later a scrapbook page). Positions and sizes
 * are fractions of the surface, so a sticker lands in the same spot at any size. In a list of
 * placements, the array order is the stacking order.
 */
export type Placement = {
  /** This copy on the surface. */
  id: string
  source: "local" | "cloud"
  /** The local key or the photo id. */
  stickerId: string
  imageUrl: string
  /** Center, 0 to 1. */
  x: number
  y: number
  /** Fraction of the surface's width. */
  width: number
  /** Image width / height. */
  aspect: number
  /** Degrees, clockwise. */
  rotation: number
}
