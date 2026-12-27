import type { Words } from "../i18n/translate"
import type { RecordId } from "./achievements"

export const COVERS = {
  grooves: { en: "Grooves", de: "Rillen" },
  sunset: { en: "Sunset", de: "Sonnenuntergang" },
  city: { en: "City at night", de: "Stadt bei Nacht" },
  waves: { en: "Sound waves", de: "Schallwellen" },
  tape: { en: "Tapes", de: "Kassetten" },
  dots: { en: "Dance floor", de: "Tanzfläche" },
} as const satisfies Record<string, Words>
export type CoverId = keyof typeof COVERS

export const COLOURS = {
  orange: { value: "#ff8a1e", title: { en: "Orange", de: "Orange" } },
  violet: { value: "#a874ff", title: { en: "Violet", de: "Violett" } },
  red: { value: "#ff5c5c", title: { en: "Red", de: "Rot" } },
  pink: { value: "#ff7ac2", title: { en: "Pink", de: "Pink" } },
  blue: { value: "#5cb4ff", title: { en: "Blue", de: "Blau" } },
  green: { value: "#5fd38a", title: { en: "Green", de: "Grün" } },
  sand: { value: "#e6cfa7", title: { en: "Sand", de: "Sand" } },
} as const satisfies Record<string, { value: string; title: Words }>
export type ColourId = keyof typeof COLOURS

export const SECTIONS = {
  shelf: { en: "Record shelf", de: "Plattenregal" },
  badges: { en: "Achievements", de: "Erfolge" },
  about: { en: "About me", de: "Über mich" },
  links: { en: "Links", de: "Links" },
  servers: { en: "Servers with VectoBeat", de: "Server mit VectoBeat" },
} as const satisfies Record<string, Words>
export type SectionId = keyof typeof SECTIONS

export type ShelfSong = { title: string; artist: string }
export type Design = { cover: CoverId; colour: ColourId; record: RecordId; sections: SectionId[]; shelf: ShelfSong[] }
export const SHELF_SIZE = 12
/** The list of servers says a lot about a person, so it has to be added on purpose. */
export const DEFAULT_DESIGN: Design = { cover: "grooves", colour: "orange", record: "black", sections: ["shelf", "badges", "about", "links"], shelf: [] }
