import { cn } from "cn"
import { BanIcon, PipetteIcon } from "lucide-react"

import { useColorInput } from "#hooks/use-color-input"

import { BACKGROUND_OPTIONS } from "../constants"
import type { PhotoBackgroundMode } from "../types"
import { BackgroundTile } from "./background-tile"
import { CloudBackgroundTiles } from "./cloud-background-tiles"

/**
 * The background choices of step 2, solo and group: the built-in ones, then the uploads, as a grid
 * that fits as many equal columns as its width allows.
 */
export function BackgroundPicker({
  selected,
  disabled = false,
  canAdd = true,
  allowNone = true,
  onSelect,
  className,
}: {
  /** For the parent's layout: how tall the list may get before it scrolls. */
  className?: string
  selected: PhotoBackgroundMode
  /** The tiles can be seen but not chosen (group members who aren't the leader). */
  disabled?: boolean
  /** Whether to offer the upload tile. It is also hidden from those who may not upload. */
  canAdd?: boolean
  /** False where people have to be cut out, as in a shared scene. */
  allowNone?: boolean
  onSelect: (background: PhotoBackgroundMode) => void
}) {
  const { color, setColor } = useColorInput()

  return (
    // The padding keeps focus rings from being clipped by a scrolling parent.
    <div
      role="group"
      aria-label="Background"
      className={cn(
        "grid auto-rows-max grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] content-start gap-2 p-1",
        className,
      )}
    >
      {BACKGROUND_OPTIONS.map((option) => {
        const isSelected = option.id === selected.id

        if (option.mode === "color") {
          // Once chosen, show the colour in use (in a group, the leader's).
          const shown = isSelected ? (selected.color ?? color) : color
          return (
            <BackgroundTile
              key={option.id}
              label={option.label}
              selected={isSelected}
              disabled={disabled}
              // The input on top is the control; this is only its picture.
              tabIndex={-1}
              aria-hidden
              thumbnail={
                <span className="grid size-full place-items-center" style={{ backgroundColor: shown }}>
                  <span className="grid size-7 place-items-center rounded-full bg-white/90 text-neutral-900 shadow-sm">
                    <PipetteIcon />
                  </span>
                </span>
              }
              overlay={
                <input
                  type="color"
                  aria-label={`Colour background${isSelected ? " (selected)" : ""}`}
                  value={shown}
                  disabled={disabled}
                  className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
                  onClick={() => onSelect({ ...option, color: shown })}
                  onChange={(e) => {
                    setColor(e.target.value)
                    onSelect({ ...option, color: e.target.value })
                  }}
                />
              }
            />
          )
        }

        const unavailable = option.mode === "origin" && !allowNone
        return (
          <BackgroundTile
            key={option.id}
            label={option.label}
            selected={isSelected}
            disabled={disabled || unavailable}
            onClick={() => onSelect(option)}
            thumbnail={
              option.mode === "origin" ? (
                <span className="grid size-full place-items-center bg-card text-muted-foreground">
                  <BanIcon className="size-6" />
                </span>
              ) : (
                <img src={option.imageUrl} alt="" className="size-full object-cover" />
              )
            }
          />
        )
      })}

      <CloudBackgroundTiles
        selected={selected}
        disabled={disabled}
        canAdd={canAdd}
        onSelect={onSelect}
      />
    </div>
  )
}
