import { useEffect, useRef } from "react"

import type { BoothScene } from "../session/types"
import { renderGroupCell, type GroupImages } from "./render-group-frame"

type GroupCellCanvasProps = {
  /** Which shot's cell to draw. */
  shot: number
  scene: BoothScene
  /** Ids of the people in the round, in join order. */
  roster: readonly number[]
  images: GroupImages
  /** The frame colour behind the pictures. */
  color: string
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
  images,
  color,
  label,
}: GroupCellCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    renderGroupCell(canvas, shot, scene, roster, images, color)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images, shot, scene, color, roster.join(",")])

  return (
    <canvas ref={canvasRef} role="img" aria-label={label} className="size-full" />
  )
}
