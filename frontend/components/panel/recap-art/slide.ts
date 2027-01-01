/** What a picture shows. */

export const FORMATS = { story: [1080, 1920], square: [1080, 1080] } as const
export type Format = keyof typeof FORMATS

/** One picture of a recap. The words come ready in the language of the page. */
export type Slide = {
  id: string
  ground: "night" | "violet" | "orange"
  /** Sentence above the large words */
  lead: string
  big: string
  under?: string
  list?: Array<{ name: string; note: string }>
  /** Hour of the day, drawn around the record */
  hour?: number
  bars?: Array<{ name: string; value: number }>
}

export const GROUNDS = {
  night: { back: "#150a24", ink: "#fff4e2", soft: "#d9c8f5", mark: "#ff8a1e" },
  violet: { back: "#3b1a78", ink: "#ffffff", soft: "#e4d8ff", mark: "#ffb066" },
  orange: { back: "#ff8a1e", ink: "#1a0b02", soft: "#3a1c05", mark: "#1a0b02" },
} as const

export const EDGE = 84
