/** A sticker file bundled with the app. It can't be deleted from the app. */
export type LocalSticker = {
  id: string
  label: string
  imageUrl: string
  /** Image width / height. */
  aspect: number
}

/** `id` is also the file name in public/images/stickers. `width` and `height` are the SVG's. */
function bundled(id: string, label: string, width: number, height: number): LocalSticker {
  return {
    id,
    label,
    imageUrl: `/images/stickers/${id}.svg`,
    aspect: width / height,
  }
}

/** In tray order. */
export const LOCAL_STICKERS: LocalSticker[] = [
  // Wearable props
  bundled("cat-ears", "Cat ears", 512, 363),
  bundled("bunny-ears", "Bunny ears", 386, 512),
  bundled("heart-glasses", "Heart glasses", 512, 210),
  bundled("round-glasses", "Round glasses", 512, 219),
  bundled("whiskers", "Whiskers", 512, 163),
  bundled("crown", "Crown", 512, 415),
  bundled("halo", "Halo", 512, 243),
  bundled("devil-horns", "Devil horns", 512, 273),
  bundled("party-hat", "Party hat", 354, 512),
  bundled("mustache", "Mustache", 512, 205),
  bundled("bow", "Bow", 512, 406),

  // Love
  bundled("placeholder-heart", "Heart", 512, 512),
  bundled("happy-heart", "Happy heart", 512, 471),
  bundled("two-hearts", "Two hearts", 512, 392),
  bundled("kiss-mark", "Kiss", 512, 357),
  bundled("love-you", "Love you", 512, 492),

  // Words
  bundled("xoxo", "XOXO", 512, 264),
  bundled("cute", "Cute!", 512, 237),
  bundled("new-year-2027", "2027", 512, 248),

  // Cats
  bundled("cat-orange", "Orange cat", 512, 492),
  bundled("cat-black", "Black cat", 512, 492),
  bundled("cat-sleepy", "Sleepy cat", 512, 492),
  bundled("paw-print", "Paw print", 512, 450),

  // Decorations
  bundled("sparkles", "Sparkles", 512, 486),
  bundled("daisy", "Daisy", 512, 512),
  bundled("tulip", "Tulip", 326, 512),
  bundled("butterfly", "Butterfly", 512, 437),
  bundled("rainbow", "Rainbow", 512, 277),
  bundled("strawberry", "Strawberry", 471, 512),
  bundled("cherries", "Cherries", 487, 512),
  bundled("tape", "Washi tape", 512, 150),
]
