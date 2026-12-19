import { useEffect, useRef } from "react"

import type { Backdrop } from "../background/backdrop"
import type { BoothScene } from "../session/types"
import { renderGroupCell, type GroupImages } from "./render-group-frame"

type GroupCellCanvasProps = {
  /** Which shot's cell to draw. */
  shot: number
  scene: BoothScene
  /** Ids of the people in the round, in join order. */
  roster: readonly number[]
  /** The leader's order (`config.layerOrder`): stacking in one scene, slice order in separate cells. */
  layerOrder: readonly number[]
  images: GroupImages
  /** The frame colour behind the pictures. */
  color: string
  /** The leader's backdrop behind the people (null for none), and the filter's CSS it is drawn with. */
  backdrop: Backdrop | null
  filter: string
  label: string
}

/**
 * One cell of the group's frame: everyone's picture for a single shot, drawn the same way the
 * final frame draws it. It fills its parent, which sets the 4:3 shape.
 */
export function GroupCellCanvas({
  shot,
  scene,
  roster,
  layerOrder,
  images,
  color,
  backdrop,
  filter,
  label,
}: GroupCellCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    renderGroupCell(canvas, shot, scene, roster, layerOrder, images, color, {
      backdrop,
      filter,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images, shot, scene, color, backdrop, filter, roster.join(","), layerOrder.join(",")])

  return (
    <canvas ref={canvasRef} role="img" aria-label={label} className="size-full" />
  )
}
