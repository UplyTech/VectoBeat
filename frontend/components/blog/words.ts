import type { Words } from "@/lib/i18n/translate"
import type { TuneId } from "@/lib/sound/tunes"
import type { BlogMusic } from "./types"

export const CATEGORY_WORDS: Record<string, Words> = {
  evenings: { en: "Evenings", de: "Abende" },
  server: { en: "Your server", de: "Dein Server" },
  music: { en: "Knowing music", de: "Musikwissen" },
  vectobeat: { en: "Behind VectoBeat", de: "Hinter VectoBeat" },
}
export const AUTHOR_WORDS: Record<string, Words> = {
  team: { en: "VectoBeat team", de: "VectoBeat-Team" },
  skull: { en: "The skull", de: "Der Totenkopf" },
}
export const MUSIC: Record<BlogMusic, TuneId> = { lofi: "low-tide", synthwave: "last-train", house: "rooftop", rock: "loose-cable" }
