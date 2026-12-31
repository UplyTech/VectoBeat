/** The four sample tunes. scripts/make-tunes.py writes them; tempo and length have to be the same there. */
export const TUNES = [
  { id: "low-tide", title: "Low Tide", style: { en: "Lo-fi", de: "Lo-Fi" }, bpm: 78, bars: 8, tint: "#c9a7ff" },
  { id: "last-train", title: "Last Train Home", style: { en: "Synthwave", de: "Synthwave" }, bpm: 104, bars: 8, tint: "#a874ff" },
  { id: "rooftop", title: "Rooftop Static", style: { en: "House", de: "House" }, bpm: 122, bars: 8, tint: "#ff8a1e" },
  { id: "loose-cable", title: "Loose Cable", style: { en: "Rock", de: "Rock" }, bpm: 132, bars: 8, tint: "#ff6b3d" },
] as const

export type Tune = (typeof TUNES)[number]
export type TuneId = Tune["id"]

/** Each file starts with a bit of the end of the loop, so that the seam cannot be heard. */
export const LEAD = 0.25
export const loopSeconds = (tune: Pick<Tune, "bpm" | "bars">) => (tune.bars * 4 * 60) / tune.bpm
export const tuneFile = (id: TuneId) => `/demo/${id}.mp3`
export const tuneById = (id: string | null) => TUNES.find((tune) => tune.id === id) ?? null
