import type { Photo } from "#features/photos"
import type { CameraFilter, TimeInterval, Experience, PhotoLayout, PhotoBackgroundMode } from "./types"

export const LAYOUTS: PhotoLayout[] = [
  { id: "single", name: "Single", shots: 1, columns: 1 },
  { id: "duo", name: "Duo", shots: 2, columns: 1 },
  { id: "strip", name: "Strip", shots: 3, columns: 1 },
  { id: "classic-strip", name: "Classic strip", shots: 4, columns: 1 },
  { id: "grid", name: "3×2 Grid", shots: 6, columns: 2 },
  // 4 rows by 2 columns.
  { id: "grid-4x2", name: "4×2 Grid", shots: 8, columns: 2 },
]

export const FILTERS: CameraFilter[] = [
  { id: "none", name: "Original", css: "none" },
  { id: "mono", name: "B&W", css: "grayscale(1) contrast(1.1)" },
  { id: "sepia", name: "Sepia", css: "sepia(0.8)" },
  {
    id: "vintage",
    name: "Vintage",
    css: "sepia(0.4) contrast(1.1) saturate(1.3) hue-rotate(-10deg)",
  },
  { id: "vivid", name: "Vivid", css: "saturate(1.8) contrast(1.1)" },
  {
    id: "cinematic",
    name: "Cinematic",
    css: "contrast(1.25) saturate(0.9) brightness(0.95) hue-rotate(-5deg)",
  }
]

export const INTERVALS: TimeInterval[] = [
  { id: "three", seconds: 3 },
  { id: "five", seconds: 5 },
  { id: "seven", seconds: 7 },
  { id: "nine", seconds: 10 },
]

export const ORIGIN_BACKGROUND_OPTION: PhotoBackgroundMode = { id: "origin", mode: "origin", label: "None" }
export const COLOR_BACKGROUND_OPTION: PhotoBackgroundMode = { id: "color", mode: "color", label: "Color", color: "#000000" }
export const LOCAL_BACKGROUND_OPTIONS: PhotoBackgroundMode[] = [
  { id: "meowl", mode: "local", label: "Meowl", imageUrl: "/images/photobooth/meowl.jpg" },
]

export const DEFAULT_EXPERIENCE: Experience = {
  filterId: "none",
  intervalId: "five",
  backgroundMode: ORIGIN_BACKGROUND_OPTION,
}

/** Preview and captured photos share this ratio so what you see is what you get. */
export const PHOTO_ASPECT = 4 / 3

export function getFilter(id: string): CameraFilter {
  return FILTERS.find((filter) => filter.id === id) ?? FILTERS[0]
}

export function getIntervalSeconds(id: string): number {
  return INTERVALS.find((interval) => interval.id === id)?.seconds ?? INTERVALS[0].seconds
}

export function toBackground(photo: Photo): PhotoBackgroundMode {
  return {
    id: photo.id,
    mode: "cloud",
    label: photo.label ?? "Background",
    imageUrl: photo.fullUrl,
  }
}

/** Lowercase hex, so they compare cleanly with <input type="color"> values. */
export const FRAME_COLORS = [
  { name: "Crisp White", value: "#FAFAFA", text: "#1F2937" },
  { name: "Charcoal", value: "#18181B", text: "#F4F4F5" },
  { name: "Cream", value: "#F5F0E6", text: "#4A4238" },
  { name: "Blush Pink", value: "#FADADD", text: "#6B3442" },
  { name: "Rose Magenta", value: "#E11D48", text: "#FFF1F2" },
  { name: "Slate Gray", value: "#64748B", text: "#F8FAFC" },
  { name: "Butter Yellow", value: "#FEF08A", text: "#5C4814" },
  { name: "Lilac", value: "#E9D5FF", text: "#4C1D95" },
  { name: "Sky Blue", value: "#BAE6FD", text: "#0C4A6E" },
]
