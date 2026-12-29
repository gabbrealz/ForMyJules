import { cn } from "cn"
import { BanIcon, PipetteIcon } from "lucide-react"

import { useColorInput } from "#hooks/use-color-input"

import type { PhotoBackgroundMode } from "../types"
import {
  ORIGIN_BACKGROUND_OPTION,
  COLOR_BACKGROUND_OPTION,
  LOCAL_BACKGROUND_OPTIONS,
  toBackground,
} from "../constants"
import { BackgroundTile } from "./background-tile"
import { AddBackgroundTile } from "./add-background-tile"
import { CloudBackgroundTiles } from "./cloud-background-tiles"

import { usePhotoFeed } from "#features/photos"

const PAGE_SIZE = 8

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
  const feed = usePhotoFeed({ kind: "photobooth-bg", pageSize: PAGE_SIZE })

  const { color, setColor } = useColorInput()
  const colorSelected = COLOR_BACKGROUND_OPTION.id === selected.id
  const colorShown = colorSelected ? (selected.color ?? color) : color

  return (
    <div
      role="group"
      aria-label="Background"
      className={cn(
        "grid auto-rows-max grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] content-start gap-2 p-1",
        className,
      )}
    >
      <BackgroundTile
        label={ORIGIN_BACKGROUND_OPTION.label}
        selected={ORIGIN_BACKGROUND_OPTION.id === selected.id}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        onClick={() => onSelect(ORIGIN_BACKGROUND_OPTION)}
        thumbnail={
          <span className="grid size-full place-items-center bg-card text-muted-foreground">
            <BanIcon className="size-6" />
          </span>
        }
      />

      <BackgroundTile
        label={COLOR_BACKGROUND_OPTION.label}
        selected={colorSelected}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        thumbnail={
          <span
            className="grid size-full place-items-center"
            style={{ backgroundColor: colorShown }}
          >
            <span className="grid size-7 place-items-center rounded-full bg-white/90 text-neutral-900 shadow-sm">
              <PipetteIcon />
            </span>
          </span>
        }
        overlay={
          <input
            type="color"
            aria-label={`Colour background${colorSelected ? " (selected)" : ""}`}
            value={colorShown}
            disabled={disabled}
            className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
            onClick={() => onSelect({ ...COLOR_BACKGROUND_OPTION, color: colorShown })}
            onChange={(e) => {
              setColor(e.target.value)
              onSelect({ ...COLOR_BACKGROUND_OPTION, color: e.target.value })
            }}
          />
        }
      />

      {canAdd && (
        <AddBackgroundTile
          onAdded={(photo) => {
            feed.prepend([photo])
            onSelect(toBackground(photo))
          }}
        />
      )}

      {LOCAL_BACKGROUND_OPTIONS.map((option) => {
        const isSelected = option.id === selected.id

        const unavailable = option.mode === "origin" && !allowNone
        return (
          <BackgroundTile
            key={option.id}
            label={option.label}
            selected={isSelected}
            disabled={disabled || unavailable}
            onClick={() => onSelect(option)}
            thumbnail={<img src={option.imageUrl} alt="" className="size-full object-cover" />}
          />
        )
      })}

      <CloudBackgroundTiles
        feed={feed}
        selected={selected}
        fallback={allowNone ? ORIGIN_BACKGROUND_OPTION : LOCAL_BACKGROUND_OPTIONS[0]}
        disabled={disabled}
        onSelect={onSelect}
      />
    </div>
  )
}
