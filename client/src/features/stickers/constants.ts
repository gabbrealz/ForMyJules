/** A sticker file bundled with the app. It can't be deleted from the app. */
export type LocalSticker = {
  id: string
  label: string
  imageUrl: string
  /** Image width / height. */
  aspect: number
}

export const LOCAL_STICKERS: LocalSticker[] = [
  {
    id: "placeholder-heart",
    label: "Heart",
    imageUrl: "/images/stickers/placeholder-heart.svg",
    aspect: 1,
  },
]
