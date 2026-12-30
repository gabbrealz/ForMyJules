import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react"
import { useNavigate } from "react-router-dom"
import { cn } from "cn"
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  RefreshCwIcon,
  UploadIcon,
} from "lucide-react"

import { useColorInput } from "#hooks/use-color-input"

import { Button } from "#components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "#components/ui/card"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "#components/ui/field"
import { Spinner } from "#components/ui/spinner"
import { canManagePhotos, useRequiredUser } from "#features/auth"
import { uploadPhoto } from "#features/photos"
import {
  StickerEditor,
  StickerTray,
  useStickerImages,
  type Placement,
} from "#features/stickers"
import { HttpError } from "#services/http-client"

import { FRAME_COLORS } from "../constants"
import { canvasToFile, loadPhotos, renderFrame } from "../render-frame"
import type { PhotoLayout } from "../types"
import { STEP_BUTTON_CLASS } from "./step-actions"

/**
 * No offset, so the frame is outlined evenly on every side: a thin grey edge
 * (visible on light and dark backgrounds) plus a soft dark glow.
 */
const FRAME_SHADOW = "0 0 0 1px rgba(128, 128, 128, 0.15), 0 0 24px 4px rgba(0, 0, 0, 0.33)";

/** Full width on phones, where the footer buttons stack; natural width from sm up. */
const FOOTER_BUTTON_CLASS = cn(STEP_BUTTON_CLASS, "w-full sm:w-auto")

/** How long the copy button shows its "copied" check. */
const COPIED_RESET_MS = 1500

type PickFrameStepProps = {
  layout: PhotoLayout
  /** Captured photos as data URLs, in layout order. */
  photos: string[]
  /** Held by the parent so they survive Back and a retake. */
  placements: Placement[]
  onPlacementsChange: Dispatch<SetStateAction<Placement[]>>
  onBack: () => void
  /** Called after a successful save, when the person wants another round. */
  onStartOver: () => void
}

type UploadStatus = "idle" | "uploading" | "done" | "error"

function describeError(error: unknown): string {
  if (error instanceof HttpError) {
    if (error.status === 403) return "Guests can't save photos to the gallery."
    if (error.code === "storage_full") {
      return "Gallery storage is almost full, so new photos can't be saved."
    }
    if (error.status === 429) {
      return "Too many uploads at once. Wait a moment and try again."
    }
    return error.message
  }
  return error instanceof Error
    ? error.message
    : "Upload failed. Please try again."
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // No Clipboard API (e.g. an insecure context): fall back to execCommand.
    const area = document.createElement("textarea")
    area.value = text
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.opacity = "0"
    document.body.append(area)
    area.select()
    const copied = document.execCommand("copy")
    area.remove()
    return copied
  }
}

export function PickFrameStep({
  layout,
  photos,
  placements,
  onPlacementsChange,
  onBack,
  onStartOver,
}: PickFrameStepProps) {
  const navigate = useNavigate()
  const user = useRequiredUser()
  const canSave = canManagePhotos(user)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const copyTimerRef = useRef<number | undefined>(undefined)

  const [images, setImages] = useState<HTMLImageElement[]>([])
  const { color, hexInput, setHexInput, isHexInvalid, applyColor, handleHexChange } = useColorInput()

  const [copied, setCopied] = useState(false)
  const [status, setStatus] = useState<UploadStatus>("idle")
  const [error, setError] = useState<string | null>(null)

  const [stickerError, setStickerError] = useState<string | null>(null)

  // A sticker that can't load is taken off, so it doesn't block saving.
  const removeFailedSticker = useCallback(
    (imageUrl: string) => {
      onPlacementsChange((current) =>
        current.filter((item) => item.imageUrl !== imageUrl)
      )
      setStickerError("Couldn't load a sticker, so it was removed.")
    },
    [onPlacementsChange]
  )
  const stickers = useStickerImages(placements, removeFailedSticker)
  const photosReady = images.length === layout.shots
  // Saving or downloading before the stickers load would leave them out.
  const ready = photosReady && stickers.ready
  const isUploading = status === "uploading"
  const isDone = status === "done"
  const controlsLocked = isUploading || isDone

  // Decode the captured photos once; colour changes only redraw.
  useEffect(() => {
    let cancelled = false
    loadPhotos(photos)
      .then((loaded) => {
        if (!cancelled) setImages(loaded)
      })
      .catch((err) => {
        console.error("Error loading photos:", err)
        if (!cancelled) setError("Couldn't load your photos for the frame.")
      })
    return () => {
      cancelled = true
    }
  }, [photos])

  // The preview canvas is also what gets saved and downloaded, so they can't
  // drift apart.
  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas && images.length) {
      renderFrame(canvas, layout, images, color, {
        placements,
        images: stickers.images,
      })
    }
  }, [images, layout, color, placements, stickers.images])

  // Cancel an in-flight upload if the person leaves the step.
  useEffect(() => () => abortRef.current?.abort(), [])

  useEffect(() => () => window.clearTimeout(copyTimerRef.current), [])

  const copyColor = async () => {
    if (!(await copyText(color.toUpperCase()))) return
    setCopied(true)
    window.clearTimeout(copyTimerRef.current)
    copyTimerRef.current = window.setTimeout(
      () => setCopied(false),
      COPIED_RESET_MS,
    )
  }

  const save = async () => {
    const canvas = canvasRef.current
    if (!canvas || !ready || !canSave) return

    const controller = new AbortController()
    abortRef.current = controller
    setStatus("uploading")
    setError(null)

    try {
      const file = await canvasToFile(canvas, `photobooth-${Date.now()}.png`)
      await uploadPhoto(file, { kind: "photobooth", signal: controller.signal, compress: false })
      setStatus("done")
    } catch (err) {
      if (controller.signal.aborted) return
      console.error("Error saving photobooth frame:", err)
      setError(describeError(err))
      setStatus("error")
    }
  }

  // Works for every role, guests included: it never touches the server.
  const download = async () => {
    const canvas = canvasRef.current
    if (!canvas || !ready) return

    try {
      const file = await canvasToFile(canvas, `photobooth-${Date.now()}.png`)
      const url = URL.createObjectURL(file)
      const link = document.createElement("a")
      link.href = url
      link.download = file.name
      document.body.append(link)
      link.click()
      link.remove()
      // Revoke later: some browsers need the URL alive while the download starts.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      console.error("Error downloading photobooth frame:", err)
      setError("Couldn't download the frame. Please try again.")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading">Pick a frame</CardTitle>
        <CardDescription>
          {canSave
            ? "Choose a colour for your frame, then save it to the gallery or download it."
            : "Choose a colour for your frame, then download it."}
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-6 md:grid-cols-2">
        <div className="relative grid min-h-48 place-items-center rounded-xl border bg-muted p-5 sm:p-8">
          {!ready && !error && <Spinner className="absolute size-6" />}
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Preview of your framed photos"
            style={{ boxShadow: FRAME_SHADOW }}
            className={cn(
              "h-auto max-h-[60svh] w-auto max-w-full",
              !photosReady && "hidden",
            )}
          />
          {photosReady && !controlsLocked && (
            <StickerEditor
              surfaceRef={canvasRef}
              placements={placements}
              onUpdate={(id, changes) =>
                onPlacementsChange((current) =>
                  current.map((item) =>
                    item.id === id ? { ...item, ...changes } : item
                  )
                )
              }
              onRemove={(id) =>
                onPlacementsChange((current) =>
                  current.filter((item) => item.id !== id)
                )
              }
              onBringToFront={(id) =>
                onPlacementsChange((current) => [
                  ...current.filter((item) => item.id !== id),
                  ...current.filter((item) => item.id === id),
                ])
              }
            />
          )}
        </div>

        {/* min-w-0 keeps the sticker row scrolling instead of widening the card. */}
        <FieldGroup className="min-w-0">
          <Field>
            <FieldLabel htmlFor="frame-color-hex">Frame colour</FieldLabel>

            <div className="grid grid-cols-3 gap-1">
              {FRAME_COLORS.map(({ name, value }) => (
                <button
                  key={value}
                  type="button"
                  title={name}
                  aria-label={name}
                  aria-pressed={color.toLowerCase() === value}
                  disabled={controlsLocked}
                  onClick={() => applyColor(value)}
                  style={{ backgroundColor: value }}
                  className={cn(
                    "nth-1:rounded-tl-md nth-3:rounded-tr-md nth-7:rounded-bl-md nth-9:rounded-br-md",
                    "aspect-30/10 lg:aspect-40/10 border-2 border-border transition-[border] hover:border-primary disabled:pointer-events-none disabled:opacity-50",
                  )}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Pick a frame colour"
                value={color}
                disabled={controlsLocked}
                onChange={(event) => applyColor(event.target.value)}
                className="h-10 basis-1/3 cursor-pointer rounded-sm border bg-background p-1 disabled:cursor-not-allowed disabled:opacity-50"
              />

              {/* One bordered box: the hex input, with the copy button attached at the right. */}
              <div
                className={cn(
                  "flex basis-2/3 h-10 min-w-0 items-center overflow-hidden rounded-sm border bg-background focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
                  isHexInvalid && "border-destructive",
                  controlsLocked && "opacity-50",
                )}
              >
                <input
                  id="frame-color-hex"
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={7}
                  value={hexInput}
                  disabled={controlsLocked}
                  aria-invalid={isHexInvalid || undefined}
                  onChange={(event) => handleHexChange(event.target.value)}
                  // Drop half-typed or invalid text and show the colour in use.
                  onBlur={() => setHexInput(color.toUpperCase())}
                  className="h-full min-w-0 flex-1 bg-transparent px-3 font-mono text-sm uppercase outline-none disabled:cursor-not-allowed"
                />
                <div className="h-full border-l">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Copy colour code"
                    aria-label="Copy colour code"
                    onClick={copyColor}
                    className="size-10 rounded-none"
                  >
                    {copied ? <CheckIcon className="size-4" /> : <CopyIcon />}
                  </Button>
                </div>
              </div>
            </div>

            <span className="sr-only" role="status">
              {copied ? "Colour code copied" : ""}
            </span>
          </Field>

          <StickerTray
            surfaceRef={canvasRef}
            disabled={controlsLocked}
            onAdd={(placement) => {
              setStickerError(null)
              onPlacementsChange((current) => [...current, placement])
            }}
            onDeleted={(stickerId) =>
              onPlacementsChange((current) =>
                current.filter((item) => item.stickerId !== stickerId)
              )
            }
          />

          {error && <FieldError>{error}</FieldError>}
          {stickerError && <FieldError>{stickerError}</FieldError>}
        </FieldGroup>
      </CardContent>

      <CardFooter>
        {isDone ? (
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-sm font-medium">
              <CheckIcon className="size-4" /> Saved to the gallery
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                hasRipple={true}
                className={FOOTER_BUTTON_CLASS}
                onClick={onStartOver}
              >
                <RefreshCwIcon /> Take more photos
              </Button>
              <Button
                type="button"
                className={FOOTER_BUTTON_CLASS}
                hasRipple={true}
                onClick={() => navigate("/gallery")}
              >
                View gallery
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              className={FOOTER_BUTTON_CLASS}
              onClick={onBack}
              disabled={isUploading}
            >
              <ArrowLeftIcon /> Back
            </Button>

            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                hasRipple={true}
                className={FOOTER_BUTTON_CLASS}
                onClick={download}
                disabled={!ready || isUploading}
              >
                <DownloadIcon /> Download
              </Button>
              { canSave &&
                <Button
                  type="button"
                  hasRipple={true}
                  className={FOOTER_BUTTON_CLASS}
                  onClick={save}
                  disabled={!ready || !canSave || isUploading}
                >
                  {isUploading ? <Spinner /> : <UploadIcon />}
                  {isUploading
                    ? "Saving…"
                    : status === "error"
                      ? "Try again"
                      : "Save to gallery"}
                </Button>
              }
            </div>
          </div>
        )}
      </CardFooter>
    </Card>
  )
}
