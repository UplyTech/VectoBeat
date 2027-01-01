/** Pictures, hats and words. */

export const VIEWS = 24
export const src = (name: string) => `/3d/skull-${name}.webp`
export const view = (index: number) => src(`turn-${String(index).padStart(2, "0")}`)

/** A tap may wobble this much, in pixels. */
export const TAP = 7

/** Pixels of finger for one picture further. */
export const PER_VIEW = 13

export const WORDS = [
  { en: "Hey. Not the head.", de: "He. Nicht am Kopf." },
  { en: "I have nothing but this.", de: "Ich hab doch nur den." },
  { en: "Softer. I am an antique.", de: "Sachte. Ich bin antik." },
  { en: "Fine. Once more, then music.", de: "Na gut. Einmal noch, dann Musik." },
]

/** On festive days it wears a hat until somebody touches it. */
export const HATS = { halloween: "halloween", winter: "winter", newyear: "party", birthday: "party" } as const
