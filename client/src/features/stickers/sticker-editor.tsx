import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react"
import { cn } from "cn"
import { BringToFrontIcon, Maximize2Icon, XIcon } from "lucide-react"

import type { Placement } from "./types"

const MIN_WIDTH = 0.08
const MAX_WIDTH = 1

/** Half a handle's size, and the closest two handle centers may get (px). */
const HANDLE_HALF = 22
const MIN_HANDLE_SPAN = 64

/** The dashed outline around the selected sticker. Change its colour here. */
const SELECTED_CLASS = "outline-2 outline-dashed outline-marigold-700"

/** A 44px touch target around a smaller visible circle. */
const HANDLE_CLASS = "absolute grid size-11 touch-none place-items-center"
/** The round handle buttons: border, fill and icon colours. */
const KNOB_CLASS = "grid size-7 place-items-center rounded-full border-2 border-marigold-700 bg-marigold-200 hover:bg-marigold-300 text-cocoa-900 shadow"

type Drag = {
  mode: "move" | "transform"
  pointerId: number
  /** The sticker as it was when the drag started. */
  start: Placement
  pointerX: number
  pointerY: number
  /** The sticker's center on screen. */
  centerX: number
  centerY: number
}

type StickerEditorProps = {
  /** The element the stickers are drawn on. Its parent must be positioned. */
  surfaceRef: RefObject<HTMLElement | null>
  placements: Placement[]
  /** `dragging` is true for the steps of a drag, which `onDragEnd` then finishes. */
  onUpdate: (id: string, changes: Partial<Placement>, dragging: boolean) => void
  onDragEnd?: (id: string) => void
  onRemove: (id: string) => void
  onBringToFront: (id: string) => void
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

/** Hit areas and handles over the surface. The stickers themselves are drawn by drawStickers. */
export function StickerEditor({
  surfaceRef,
  placements,
  onUpdate,
  onDragEnd,
  onRemove: remove,
  onBringToFront: bringToFront,
}: StickerEditorProps) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<Drag | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [box, setBox] = useState({ left: 0, top: 0, width: 0, height: 0 })

  // Keep the overlay exactly over the surface. The parent is observed too,
  // because the surface can move without changing size.
  useEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return

    const observer = new ResizeObserver(() => {
      setBox({
        left: surface.offsetLeft,
        top: surface.offsetTop,
        width: surface.offsetWidth,
        height: surface.offsetHeight,
      })
    })
    observer.observe(surface)
    if (surface.parentElement) observer.observe(surface.parentElement)
    return () => observer.disconnect()
  }, [surfaceRef])

  // Pressing anywhere else deselects.
  useEffect(() => {
    const deselect = (event: globalThis.PointerEvent) => {
      if (!overlayRef.current?.contains(event.target as Node)) {
        setSelectedId(null)
      }
    }
    document.addEventListener("pointerdown", deselect)
    return () => document.removeEventListener("pointerdown", deselect)
  }, [])

  const update = (id: string, changes: Partial<Placement>) =>
    onUpdate(id, changes, true)

  const startDrag = (
    event: PointerEvent<HTMLElement>,
    sticker: Placement,
    mode: Drag["mode"]
  ) => {
    event.stopPropagation()
    const overlay = overlayRef.current
    if (!overlay || event.button !== 0) return
    // Ignore a second finger. A drag whose sticker someone else removed is over.
    const active = dragRef.current
    if (active && placements.some((item) => item.id === active.start.id)) return

    event.currentTarget.setPointerCapture(event.pointerId)
    setSelectedId(sticker.id)
    const rect = overlay.getBoundingClientRect()
    dragRef.current = {
      mode,
      pointerId: event.pointerId,
      start: sticker,
      pointerX: event.clientX,
      pointerY: event.clientY,
      centerX: rect.left + sticker.x * rect.width,
      centerY: rect.top + sticker.y * rect.height,
    }
  }

  const drag = (event: PointerEvent<HTMLElement>) => {
    const current = dragRef.current
    if (!current || current.pointerId !== event.pointerId) return
    const { start, pointerX, pointerY, centerX, centerY } = current

    if (current.mode === "move") {
      update(start.id, {
        x: clamp(start.x + (event.clientX - pointerX) / box.width, 0, 1),
        y: clamp(start.y + (event.clientY - pointerY) / box.height, 0, 1),
      })
      return
    }

    // The distance from the center sets the size, the angle around it the rotation.
    const fromX = pointerX - centerX
    const fromY = pointerY - centerY
    const toX = event.clientX - centerX
    const toY = event.clientY - centerY
    const scale = Math.hypot(toX, toY) / (Math.hypot(fromX, fromY) || 1)
    const turn = Math.atan2(toY, toX) - Math.atan2(fromY, fromX)
    update(start.id, {
      width: clamp(start.width * scale, MIN_WIDTH, MAX_WIDTH),
      rotation: (start.rotation + (turn * 180) / Math.PI) % 360,
    })
  }

  const endDrag = (event: PointerEvent<HTMLElement>) => {
    const current = dragRef.current
    if (current?.pointerId !== event.pointerId) return
    dragRef.current = null
    onDragEnd?.(current.start.id)
  }

  const handleKeyDown = (
    event: KeyboardEvent<HTMLElement>,
    sticker: Placement
  ) => {
    if (event.target !== event.currentTarget) return
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault()
      remove(sticker.id)
      return
    }
    const step = event.shiftKey ? 0.05 : 0.01
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    onUpdate(
      sticker.id,
      {
        x: clamp(sticker.x + move[0], 0, 1),
        y: clamp(sticker.y + move[1], 0, 1),
      },
      false
    )
  }

  return (
    <div
      ref={overlayRef}
      className="pointer-events-none absolute"
      style={box}
    >
      {placements.map((sticker, index) => {
        const width = sticker.width * box.width
        const height = width / sticker.aspect
        const selected = sticker.id === selectedId
        // On a small sticker the handles move outwards, leaving its middle free to drag.
        const offsetX = -HANDLE_HALF - Math.max(0, (MIN_HANDLE_SPAN - width) / 2)
        const offsetY = -HANDLE_HALF - Math.max(0, (MIN_HANDLE_SPAN - height) / 2)

        return (
          <div
            key={sticker.id}
            role="group"
            tabIndex={0}
            aria-label={`Sticker ${index + 1}. Arrow keys move it, Delete removes it.`}
            onFocus={() => setSelectedId(sticker.id)}
            onKeyDown={(event) => handleKeyDown(event, sticker)}
            onPointerDown={(event) => startDrag(event, sticker, "move")}
            onPointerMove={drag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className={cn(
              "pointer-events-auto absolute cursor-move touch-none select-none [-webkit-touch-callout:none]",
              selected ? SELECTED_CLASS : "outline-none"
            )}
            style={{
              left: sticker.x * box.width - width / 2,
              top: sticker.y * box.height - height / 2,
              width,
              height,
              transform: `rotate(${sticker.rotation}deg)`,
            }}
          >
            {selected && (
              <>
                <button
                  type="button"
                  aria-label="Delete sticker"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => remove(sticker.id)}
                  className={HANDLE_CLASS}
                  style={{ top: offsetY, left: offsetX }}
                >
                  <span className={KNOB_CLASS}>
                    <XIcon className="size-4" />
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="Bring sticker to front"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => bringToFront(sticker.id)}
                  className={HANDLE_CLASS}
                  style={{ bottom: offsetY, left: offsetX }}
                >
                  <span className={KNOB_CLASS}>
                    <BringToFrontIcon className="size-4" />
                  </span>
                </button>
                <span
                  aria-hidden="true"
                  onPointerDown={(event) => startDrag(event, sticker, "transform")}
                  className={cn(HANDLE_CLASS, "cursor-nwse-resize")}
                  style={{ right: offsetX, bottom: offsetY }}
                >
                  <span className={KNOB_CLASS}>
                    <Maximize2Icon className="size-4 rotate-90" />
                  </span>
                </span>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
