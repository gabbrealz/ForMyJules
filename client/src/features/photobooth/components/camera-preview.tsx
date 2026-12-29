import {
  useEffect,
  useRef,
  type ReactNode,
  type RefObject,
  type CSSProperties,
} from "react"
import { cn } from "cn"
import { RefreshCwIcon } from "lucide-react"

import { hexToRgb } from "#utils/color"

import { type PhotoBackgroundMode } from "../types"
import { ORIGIN_BACKGROUND_OPTION } from "../constants"

import { Button } from "#components/ui/button"
import { Spinner } from "#components/ui/spinner"

import { useBackgroundRemoval } from "../hooks/use-background-removal"
import type { CameraState } from "../hooks/use-camera"

type CameraPreviewProps = {
  camera: CameraState
  filter?: string
  videoRef?: RefObject<HTMLVideoElement | null>
  backgroundMode?: PhotoBackgroundMode
  /**
   * Receives the element to take photos from: the cutout canvas while the
   * background is removed, otherwise the <video>. Both are unmirrored and
   * uncropped, and have the camera's resolution.
   */
  captureRef?: RefObject<HTMLVideoElement | HTMLCanvasElement | null>
  className?: string
  /** Overlays such as a countdown or a progress badge. */
  children?: ReactNode
}

// Mirrored like a selfie camera, cropped to 4:3 to match captured photos.
export function CameraPreview({
  camera,
  filter,
  videoRef,
  backgroundMode = ORIGIN_BACKGROUND_OPTION,
  captureRef,
  className,
  children,
}: CameraPreviewProps) {
  const ownRef = useRef<HTMLVideoElement>(null)
  const ref = videoRef ?? ownRef
  const cutoutRef = useRef<HTMLCanvasElement>(null)
  const { stream, error, isStarting, retry } = camera

  const removeBackground = backgroundMode.mode !== "origin"

  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream
  }, [ref, stream, error])

  const removal = useBackgroundRemoval({
    enabled: removeBackground && !!stream && !error,
    videoRef: ref,
    canvasRef: cutoutRef,
  })
  const showCutout = removeBackground && removal.status === "ready"

  useEffect(() => {
    if (!captureRef) return
    captureRef.current = showCutout ? cutoutRef.current : ref.current
    return () => {
      captureRef.current = null
    }
  }, [captureRef, showCutout, ref, stream, error])

  let backgroundStyle: CSSProperties = {};

  if (backgroundMode.imageUrl) {
    backgroundStyle = {
      backgroundImage: `url(${JSON.stringify(backgroundMode.imageUrl)})`,
      backgroundSize: "cover",
      filter
    }
  }
  else if (backgroundMode.mode === "color") {
    const baseColor = backgroundMode.color ?? "#000000"
    const rgb = hexToRgb(baseColor)

    backgroundStyle = rgb
      ? {
        backgroundColor: baseColor,
        backgroundImage: [
          // Wide overhead light cone across the backdrop.
          "radial-gradient(ellipse 135% 110% at 50% 0%, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.09) 52%, rgba(255, 255, 255, 0.02) 100%)",
          // Gentle full-height lift so the backdrop stays readable.
          "linear-gradient(180deg, rgba(255, 255, 255, 0.09) 0%, rgba(255, 255, 255, 0.04) 55%, rgba(255, 255, 255, 0.01) 100%)",
          // Soft bottom-left shadow pool.
          "radial-gradient(ellipse 42% 32% at 0% 100%, rgba(0, 0, 0, 0.28) 0%, rgba(0, 0, 0, 0.08) 55%, rgba(0, 0, 0, 0) 100%)",
          // Soft bottom-right shadow pool.
          "radial-gradient(ellipse 42% 32% at 100% 100%, rgba(0, 0, 0, 0.28) 0%, rgba(0, 0, 0, 0.08) 55%, rgba(0, 0, 0, 0) 100%)",
        ].join(", "),
        backgroundRepeat: "no-repeat",
        filter,
      }
      : { backgroundColor: baseColor, filter }
  }

  return (
    <div
      style={backgroundStyle}
      className={cn(
        "relative aspect-4/3 w-full overflow-hidden rounded-xl border shadow-lg bg-black",
        className,
      )}
    >
      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-cream">
          <p className="text-sm font-medium">{error}</p>
          <Button type="button" variant="secondary" onClick={retry}>
            <RefreshCwIcon /> Try again
          </Button>
        </div>
      ) : (
        <>
          <video
            ref={ref}
            autoPlay
            playsInline
            muted
            style={removeBackground ? undefined : { filter }}
            className={cn(
              "size-full -scale-x-100 object-cover",
              showCutout && "opacity-0",
            )}
          />
          {removeBackground && (
            <canvas
              ref={cutoutRef}
              aria-hidden
              className={cn(
                "absolute inset-0 size-full -scale-x-100 object-cover",
                !showCutout && "opacity-0",
              )}
            />
          )}
          {isStarting && (
            <div className="absolute inset-0 grid place-items-center text-cream">
              <Spinner className="size-6" />
            </div>
          )}
          {removeBackground && removal.status === "loading" && (
            <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1 text-xs text-cream">
              <Spinner className="size-3.5" /> Preparing background removal…
            </div>
          )}
          {removeBackground && removal.status === "error" && (
            <div
              role="alert"
              title={removal.error ?? undefined}
              className="absolute right-3 bottom-3 left-3 rounded-md bg-black/70 px-3 py-2 text-xs text-cream"
            >
              Background removal isn't available right now, so you're seeing
              the normal camera.
            </div>
          )}
        </>
      )}
      {children}
    </div>
  )
}
