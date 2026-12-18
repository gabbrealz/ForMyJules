import { mbToBytes } from "./utils.ts"

export const SERVER_ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]

export const MAX_IMAGE_SIZE = mbToBytes(10)
export const SAFE_IMAGE_SIZE = mbToBytes(5)
