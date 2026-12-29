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
  { id: "vintage", name: "Vintage", css: "sepia(0.4) contrast(1.1) saturate(1.3) hue-rotate(-10deg)" },
  { id: "vivid", name: "Vivid", css: "saturate(1.8) contrast(1.1)" },
  { id: "cinematic", name: "Cinematic", css: "contrast(1.25) saturate(0.9) brightness(0.95) hue-rotate(-5deg)" },
  { id: "cool-blue", name: "Cool Blue", css: "sepia(0.5) hue-rotate(180deg) saturate(1.3) contrast(1.05)" },
  { id: "emerald", name: "Emerald", css: "sepia(0.45) hue-rotate(105deg) saturate(1.25) contrast(1.05)" },
  { id: "rose-tint", name: "Rose", css: "sepia(0.45) hue-rotate(295deg) saturate(1.4) brightness(1.05)" }
];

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
  { id: "beige-curtain", mode: "local", label: "Beige Curtain", imageUrl: "/images/photobooth/beige-curtain.jpg" },
  { id: "red-curtain", mode: "local", label: "Red Curtain", imageUrl: "/images/photobooth/red-curtain.jpg" },
  { id: "curtain-lights", mode: "local", label: "Curtain Lights", imageUrl: "/images/photobooth/curtain-lights.jpg" },
  { id: "newspaper-lights", mode: "local", label: "Newspaper Lights", imageUrl: "/images/photobooth/newspaper-lights.jpg" },
  { id: "blue-checkered-hearts", mode: "local", label: "Blue Checkered Hearts", imageUrl: "/images/photobooth/blue-checkered-hearts.png" },
  { id: "starry-red-cloth", mode: "local", label: "Starry Red Cloth", imageUrl: "/images/photobooth/starry-red-cloth.png" },
  { id: "starry-tablecloth", mode: "local", label: "Starry Tablecloth", imageUrl: "/images/photobooth/starry-tablecloth.png" },
  { id: "starry-vintage-tablecloth", mode: "local", label: "Starry Vintage Tablecloth", imageUrl: "/images/photobooth/starry-vintage-tablecloth.jpg" },
  { id: "daisy-grass", mode: "local", label: "Daisy Grass", imageUrl: "/images/photobooth/daisy-grass.jpg" },
  { id: "wood-and-stars", mode: "local", label: "Wood and Stars", imageUrl: "/images/photobooth/wood-and-stars.jpg" },
  { id: "neutral-bookstore", mode: "local", label: "Neutral Bookstore", imageUrl: "/images/photobooth/neutral-bookstore.jpg" },
  { id: "dark-brick-wall", mode: "local", label: "Dark Brick Wall", imageUrl: "/images/photobooth/dark-brick-wall.jpg" },
  { id: "neon-brick-wall", mode: "local", label: "Neon Brick Wall", imageUrl: "/images/photobooth/neon-brick-wall.jpg" },
  { id: "night-sky", mode: "local", label: "Night Sky", imageUrl: "/images/photobooth/night-sky.jpg" },
  { id: "ocean-dream", mode: "local", label: "Ocean Dream", imageUrl: "/images/photobooth/ocean-dream.jpg" },
  { id: "on-clouds", mode: "local", label: "On Clouds", imageUrl: "/images/photobooth/on-clouds.jpg" },
  { id: "underwater", mode: "local", label: "Underwater", imageUrl: "/images/photobooth/underwater.jpg" },
  { id: "y2k-black-stars-on-white", mode: "local", label: "Y2K Black Stars on White", imageUrl: "/images/photobooth/y2k-black-stars-on-white.jpg" },
  { id: "y2k-blue-waves", mode: "local", label: "Y2K Blue Waves", imageUrl: "/images/photobooth/y2k-blue-waves.png" },
  { id: "y2k-chromatic-blobs", mode: "local", label: "Y2K Chromatic Blobs", imageUrl: "/images/photobooth/y2k-chromatic-blobs.png" },
  { id: "y2k-chromatic-blue-bg", mode: "local", label: "Y2K Chromatic Blue BG", imageUrl: "/images/photobooth/y2k-chromatic-blue-bgjpg.jpg" },
  { id: "y2k-iridescent-waves", mode: "local", label: "Y2K Iridescent Waves", imageUrl: "/images/photobooth/y2k-iridescent-waves.jpg" },
  { id: "comics", mode: "local", label: "Comics", imageUrl: "/images/photobooth/comics.jpg" },
  { id: "sun-retro-rays", mode: "local", label: "Sun Retro Rays", imageUrl: "/images/photobooth/sun-retro-rays.jpg" },
  { id: "golden-globes", mode: "local", label: "Golden Globes", imageUrl: "/images/photobooth/golden-globes.jpg" },
]

export const DEFAULT_EXPERIENCE: Experience = {
  filterId: "none",
  intervalId: "five",
  backgroundMode: ORIGIN_BACKGROUND_OPTION,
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
